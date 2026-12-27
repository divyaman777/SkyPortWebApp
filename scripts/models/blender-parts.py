"""Triangles of every object in a Blender file, for build-rocket-models.mjs.

Usage: python blender-parts.py <file.zip> <target>
Writes <target>.json, a list of parts, and <target>.bin: for each part its
vertices (position and normal, 6 floats) and its indices (32 bit).
"""
import json
import os
import sys
import tempfile
import zipfile

import bpy
import numpy as np


def triangles(item, graph):
    """Corner positions, corner normals (n, 3, 3) and the material slot of each triangle."""
    shape = item.evaluated_get(graph).to_mesh()
    shape.calc_loop_triangles()
    count = len(shape.loop_triangles)
    read = lambda source, name, size, kind: (lambda out: (source.foreach_get(name, out), out)[1])(np.zeros(size, kind))
    loops = read(shape.loop_triangles, 'loops', count * 3, 'i4')
    slots = read(shape.loop_triangles, 'material_index', count, 'i4')
    owners = read(shape.loops, 'vertex_index', len(shape.loops), 'i4')
    points = read(shape.vertices, 'co', len(shape.vertices) * 3, 'f4').reshape(-1, 3)
    normals = read(shape.corner_normals, 'vector', len(shape.loops) * 3, 'f4').reshape(-1, 3)
    place = np.array(item.matrix_world)
    turn = np.linalg.inv(place[:3, :3]).T
    points = (points @ place[:3, :3].T + place[:3, 3])[owners[loops]].reshape(-1, 3, 3)
    normals = (normals[loops] @ turn.T).reshape(-1, 3, 3)
    normals /= np.maximum(np.linalg.norm(normals, axis=2, keepdims=True), 1e-9)
    if np.linalg.det(place[:3, :3]) < 0:  # mirrored parts would be inside out
        points, normals = points[:, ::-1], normals[:, ::-1]
    return points, normals, slots


def main(archive, target):
    with tempfile.TemporaryDirectory() as folder:
        with zipfile.ZipFile(archive) as packed:
            name = next(entry for entry in packed.namelist() if entry.endswith('.blend'))
            path = packed.extract(name, folder)
        bpy.ops.wm.open_mainfile(filepath=path, use_scripts=False)
    graph = bpy.context.evaluated_depsgraph_get()
    parts, offset = [], 0
    with open(f'{target}.bin', 'wb') as binary:
        for item in bpy.data.objects:
            if item.type != 'MESH' or not len(item.data.polygons):
                continue
            points, normals, slots = triangles(item, graph)
            for slot in np.unique(slots):
                chosen = slots == slot
                materials = item.material_slots
                material = materials[slot].material.name if slot < len(materials) and materials[slot].material else None
                corners = np.hstack([np.round(points[chosen].reshape(-1, 3), 4), np.round(normals[chosen].reshape(-1, 3), 2)])
                vertices, indices = np.unique(corners, axis=0, return_inverse=True)
                binary.write(vertices.astype('<f4').tobytes())
                binary.write(indices.ravel().astype('<u4').tobytes())
                parts.append({
                    'object': item.name, 'material': material, 'offset': offset, 'vertices': len(vertices), 'indices': indices.size,
                    'lo': vertices[:, :3].min(0).tolist(), 'hi': vertices[:, :3].max(0).tolist(),
                })
                offset += len(vertices) * 24 + indices.size * 4
    with open(f'{target}.json', 'w') as listing:
        json.dump(parts, listing)


if __name__ == '__main__':
    os.makedirs(os.path.dirname(sys.argv[2]), exist_ok=True)
    main(sys.argv[1], sys.argv[2])
