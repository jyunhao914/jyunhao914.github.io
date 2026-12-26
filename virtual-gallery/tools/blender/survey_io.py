"""Read an export written by survey.mjs. Positions are in metres, with Y up."""
from pathlib import Path
import json
import numpy as np

class Survey:
    def __init__(self, root):
        self.root=Path(root)
        meta=json.loads((self.root/'scene.json').read_text())
        self.nodes=meta['nodes']
        self.mats=meta['materials']
        self.geom=meta['geometries']
        self.camera=meta['camera']
        self.data=b''.join((self.root/f'chunk{offset}').read_bytes() for offset in range(0,meta['bytes'],4194304))
    def array(self,node,key):
        ref=self.geom[str(node['mesh'])][key]
        if ref is not None:
            start,n,k=ref
            return np.frombuffer(self.data,'<f4',n*k,start).reshape(n,k)
    def faces(self,node):
        idx=self.array(node,'indices')
        if idx is None:
            return np.arange(len(self.array(node,'pos')),dtype=np.int32).reshape(-1,3)
        return idx.reshape(-1,3).astype(np.int32)
    def material(self,node):
        return self.mats[str(node['mat'])]
    def world(self,node):
        m=np.array(node['instances'][0]).reshape(4,4).T
        return self.array(node,'pos') @ m[:3,:3].T + m[:3,3]
