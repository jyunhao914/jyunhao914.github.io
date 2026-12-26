"""Build the landscape height and solar horizon buffers for the museum.

Run with the unmodified N24E121.hgt.gz from Mapzen Skadi, Python 3, NumPy
and SciPy. See materials/LICENSE.txt for attribution and source location.
The garden is imaginary. Its apron, radial distances and relief are adapted
to the scale of the court. No off-site request is made by the visitor.
"""
import gzip
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter


def build(source, lon=121.142, lat=24.163):
    with gzip.open(source, 'rb') as data:
        grid = np.frombuffer(data.read(), '>i2').reshape(3601, 3601).astype('f')
    # Sample actual watersheds, facing the valley towards the approach.
    sectors, rows = 768, 97
    angles = np.arange(sectors)*2*np.pi/sectors
    dist = np.geomspace(316., 2480., rows)[:, None]
    metres = (dist-232.)*5.75
    bearing = angles-np.radians(60.)
    u = (lon-121)*3600 + metres*np.cos(bearing)/(30.92*np.cos(np.radians(lat)))
    v = (25-lat)*3600 + metres*np.sin(bearing)/30.77
    if min(u.min(), v.min()) < 0 or max(u.max(), v.max()) > 3600:
        raise ValueError("tile does not cover the requested region")
    height = map_coordinates(grid, [v, u], order=1)
    if height.min() < 0:
        raise ValueError("unfilled elevation void")
    datum = grid[round((25-lat)*3600), round((lon-121)*3600)]
    blend = np.clip((dist-316)/265, 0, 1)
    # Below the survey resolution, vary canopy heights without introducing
    # a vertical seam on the wrap meridian or changing drainage at large scale.
    rng = np.random.default_rng(927)
    modes = ('reflect', 'wrap')
    woods = gaussian_filter(rng.normal(size=height.shape), (1.25, 1.8), mode=modes)
    crowns = gaussian_filter(rng.normal(size=height.shape), (.43, .68), mode=modes)
    height = 4 + blend*blend*(3-2*blend)*((height-datum)*.157 + 7*woods + 1.75*crowns)
    # Measure the highest obstructing elevation in eight compass directions
    # on the final relief. Start just beyond the local normal's footprint.
    x, z = dist*np.cos(angles), dist*np.sin(angles)
    pack = np.zeros((rows, sectors, 6), dtype=np.uint8)
    pack[:, :, :2] = np.rint(height*32).astype('<i2').view('u1').reshape(rows, sectors, 2)
    for slot in range(8):
        a = slot*np.pi/4
        slope = np.zeros_like(height)
        for step in np.geomspace(17., 2550., 41):
            dx, dz = x+step*np.cos(a), z+step*np.sin(a)
            j = np.log(np.hypot(dx, dz)/316.)*((rows-1)/np.log(2480./316.))
            i = np.arctan2(dz, dx)*sectors/(np.pi*2) % sectors
            ok = (j >= 0) & (j <= rows-1)
            hit = map_coordinates(height, [np.clip(j, 0, rows-1), i], order=1, mode='grid-wrap')
            slope = np.maximum(slope, np.where(ok, (hit-height-2)/step, 0))
        # Four bits per horizon. The elevation of a low sun needs finer steps.
        code = np.sqrt(np.clip(np.arctan(slope)/1.2, 0, 1))*15
        pack[:, :, 2+slot//2] |= np.rint(code).astype('u1') << (4*(slot % 2))
    return pack


if __name__ == '__main__':
    terrain = build(*[arg if i == 0 else float(arg) for i, arg in enumerate(sys.argv[1:])])
    terrain.tofile(Path(__file__).resolve().parents[1]/'materials/highlands.bin')
