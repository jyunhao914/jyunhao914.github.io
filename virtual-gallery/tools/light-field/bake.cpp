#include <iostream>
#include <vector>
#include <cmath>
#include <algorithm>
#include <thread>
#include <atomic>
using namespace std;
struct V {
 float v[3];
 float& operator[](int i){return v[i];}
 V operator+(V b) {return {v[0]+b[0],v[1]+b[1],v[2]+b[2]};}
 V operator-(V b) {return {v[0]-b[0],v[1]-b[1],v[2]-b[2]};}
 V operator*(float s){return {v[0]*s,v[1]*s,v[2]*s};}
 V cross(V b){return {v[1]*b[2]-v[2]*b[1],v[2]*b[0]-v[0]*b[2],v[0]*b[1]-v[1]*b[0]};}
 float dot(V b){return v[0]*b[0]+v[1]*b[1]+v[2]*b[2];}
};
struct Tri {V a,b,c,cen;};
vector<Tri> mesh;
struct Node {V lo,hi;int left,right,axis,start,len;};
vector<Node> tree; int len=0;
int build(int a,int b){
 int id=len++;Node &n=tree[id]; n.lo={1000,1000,1000};n.hi=n.lo*(-1);V mn=n.lo,mx=n.hi;
 for(int i=a;i<b;i++){
  auto &t=mesh[i];
  for(int j=0;j<3;j++){
   mn[j]=min(mn[j],t.cen[j]);mx[j]=max(mx[j],t.cen[j]);
   for(auto q:{t.a,t.a+t.b,t.a+t.c}){n.lo[j]=min(n.lo[j],q[j]-.000001f);n.hi[j]=max(n.hi[j],q[j]+.000001f);}
  }
 }
 if(b-a<=5){n.start=a;n.len=b-a;return id;}
 V sz=mx-mn;int k=max_element(sz.v,sz.v+3)-sz.v; n.axis=k;
 auto it=partition(mesh.begin()+a,mesh.begin()+b,[&](Tri &t){return t.cen[k]<(mn[k]+mx[k])*.5f;});
 int m=it-mesh.begin();if(m==a||m==b)m=(a+b)/2;
 n.left=build(a,m);n.right=build(m,b);return id;
}
float trace(V o,V d,V &normal,float limit=60){
 V inv={1/d[0],1/d[1],1/d[2]};int stack[128]={},top=1;
 while(top){
  auto &n=tree[stack[--top]];float near=0,far=limit;
  for(int i=0;i<3;i++){float l=(n.lo[i]-o[i])*inv[i],h=(n.hi[i]-o[i])*inv[i];near=max(near,min(l,h));far=min(far,max(l,h));}
  if(near>far)continue;
  if(!n.len){bool f=d[n.axis]<0;stack[top++]=f?n.left:n.right;stack[top++]=f?n.right:n.left;continue;}
  for(int i=n.start;i<n.start+n.len;i++){
   auto &t=mesh[i];V h=d.cross(t.c);float det=t.b.dot(h);if(abs(det)<1.e-10f)continue;
   V q=o-t.a;float u=q.dot(h)/det;if(u<0||u>1)continue;
   V p=q.cross(t.b);float v=d.dot(p)/det;if(v<0||u+v>1)continue;
   float f=t.c.dot(p)/det; if(f>.0001&&f<limit){limit=f; normal=t.b.cross(t.c); }
  }
 }
 return limit;
}
struct Patch {int x,y,axis,sign;float offset,u0,v0,u1,v1;};
// Plane origins match the finished stone, not backing walls. Metres, +Y up.
Patch patches[]={
 {3,3,1,1,0,-5.7,-9.9,5.7,5.9},
 {287,3,1,1,0,-.60,-26.05,5.70,-9.9},
 {3,393,1,1,3.6,-9.72,-42.65,8.11,-34.45},
 {447,3,0,1,.9,-17.31,0,-9.68,2.98},
 {447,81,0,-1,4.98,-17.31,0,-9.68,2.98},
 {3,599,2,1,-42.65,-9.72,3.6,8.11,7.24},
 {3,693,2,-1,-34.45,-9.72,3.6,8.11,7.24},
 {438,599,0,1,-9.72,-42.65,3.6,-34.45,7.24},
 {438,693,0,-1,8.11,-42.65,3.6,-34.45,7.24}
};
const int W=640,H=788,S=24,N=144;
unsigned char img[H][W][3],smoothed[H][W][3];
V unit(V a){return a*(1.f/sqrt(max(1.e-18f,a.dot(a))));}
// Cosine-weighted hemispherical visibility and one diffuse bounce.
// The broad frontal and ceiling light sources are sampled separately
// from the moving sun. Separate near and far integrals preserve contacts.
V indirect(V o,V d){
 V n={};float f=trace(o,d,n,7.f);
 V q=o+d*f;
 float occ=1/(1+8.f*f*f);
 float broad=1/(1+.53f*f*f);
 bool upper=o[2]<-30, passage=o[2]<-9.67f;
 float power=0;
 if(f<6.99f){
   n=unit(n);if(n.dot(d)>0)n=n*(-1);
   V emitter=upper?V{.44,6.92,-38.55}:passage?
     V{2.61,2.9f,clamp(-11.59f+round((q[2]+11.59f)/2.3f)*2.3f,-20.7f,-11.59f)}:V{0,4.57,-2.82};
   if(upper&&abs(q[0])>4.6)emitter[0]=q[0]<0?-7.22f:6.47f;
   V ray=emitter-q;
   float len=sqrt(ray.dot(ray));V dir=unit(ray);
   float factor=n.dot(dir);
   if(factor>.001f && trace(q+n*.006f,dir,n,len)>len-.02f)
      power=factor/(1.f+ray.dot(ray)*.11f);
   if(upper&&q[1]>7.02&&q[1]<7.14&&abs(q[2]+38.55)<2.07)power=.9f;
 }
 return {1-occ,1-broad,power*1.7f};
}
vector<pair<int,int>> jobs;
atomic<int> cursor(0);
void worker(){
 while(true){
  int j=cursor++;if(j>=jobs.size())break;
  auto p=patches[jobs[j].first];int y=jobs[j].second;
  int a=p.axis,u=a==0?2:0,v=a==1?2:1;
  for(int x=-2;x<=ceil((p.u1-p.u0)*S)+1;x++){
   V o={};o[a]=p.offset+p.sign*.005f;o[u]=clamp(p.u0+(x+.5f)/S,p.u0+.003f,p.u1-.003f);o[v]=clamp(p.v0+(y+.5f)/S,p.v0+.003f,p.v1-.003f);
   float rot=(x*0.75487766+y*0.56984029)*6.2831853f;
   V sum={};
   for(int i=0;i<N;i++){
    float phi=rot+i*2.39996323f,t=(i+.5f)/N;V d={};
    d[a]=sqrt(1-t)*p.sign;d[u]=sqrt(t)*cos(phi);d[v]=sqrt(t)*sin(phi);
    sum=sum+indirect(o,d);
   }
   auto b=img[y+p.y][x+p.x];
   for(int k=0;k<3;k++)b[k]=round(255*sqrt(min(1.f,sum[k]/N)));
  }
 }
}
int main(){
 Tri t;
 while(scanf("%f%f%f%f%f%f%f%f%f",&t.a[0],&t.a[1],&t.a[2],&t.b[0],&t.b[1],&t.b[2],&t.c[0],&t.c[1],&t.c[2])==9){
 t.cen=(t.a+t.b+t.c)*(1.f/3);t.b=t.b-t.a;t.c=t.c-t.a;mesh.push_back(t);}
 if(mesh.empty())return 1;tree.resize(mesh.size()*2);build(0,mesh.size());
 for(int i=0;i<sizeof(patches)/sizeof(Patch);i++)
  for(int y=-2;y<=ceil((patches[i].v1-patches[i].v0)*S)+1;y++)jobs.push_back({i,y});
 vector<thread>w;for(int i=0;i<8;i++)w.emplace_back(worker);for(auto &t:w)t.join();
 printf("P6\n%d %d\n255\n",W,H);
 for(auto &p:patches){
  int x1=ceil((p.u1-p.u0)*S)+1,y1=ceil((p.v1-p.v0)*S)+1;
  for(int y=-2;y<=y1;y++)for(int x=-2;x<=x1;x++)for(int k=0;k<3;k++){
    float sum=0,tot=0;int r=k==2?4:2;
    for(int a=-r;a<=r;a++)for(int b=-r;b<=r;b++){
     auto s=img[p.y+clamp(y+a,-2,y1)][p.x+clamp(x+b,-2,x1)];
     float d=s[0]-img[p.y+y][p.x+x][0];
     float w=exp(-(a*a+b*b)*(k==2?.18f:.53f)-d*d*.0021f);
     tot+=w;sum+=s[k]*w;}
    smoothed[p.y+y][p.x+x][k]=round(sum/tot);
   }
 }
 fwrite(smoothed,1,sizeof(img),stdout);
}
