#!/usr/bin/env python3
"""
Bakes public/models/rider.glb: a rigged, skinned young-adult cyclist built from the
MakeHuman base mesh, skeleton and body-shape targets (all released CC0 by the
MakeHuman project: https://github.com/makehumancommunity/makehuman).

  - athletic young male body (MakeHuman macro targets)
  - tight cycling kit painted as separate materials: jersey (+ accent panels),
    bib shorts with leg grippers, full-finger gloves, socks
  - fitted shells grown from the body surface: helmet, wraparound glasses, shoes
  - 163-bone MakeHuman default skeleton, 4 weights per vertex
  - faces -Z (same as the bikes), metres, Y up

Usage:
  git clone --depth 1 https://github.com/makehumancommunity/makehuman.git /tmp/mh
  python3 tools/build-rider.py /tmp/mh/makehuman/data public/models/rider.glb

Only needs numpy. The game recolours the jersey per bike at runtime.
"""
import json
import os
import struct
import sys
from collections import Counter, defaultdict

import numpy as np

DATA = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mh/makehuman/data'
OUT = sys.argv[2] if len(sys.argv) > 2 else ('public/models/rider-female.glb' if os.environ.get('RIDER_BODY') == 'female' else 'public/models/rider.glb')

# ── 1. base mesh ────────────────────────────────────────────────────────────
verts, uvs, faces = [], [], []  # faces: list of [(v, vt), ...] for group 'body'
group = None
for line in open(os.path.join(DATA, '3dobjs/base.obj')):
    if line.startswith('v '):
        verts.append([float(x) for x in line.split()[1:4]])
    elif line.startswith('vt '):
        uvs.append([float(x) for x in line.split()[1:3]])
    elif line.startswith('g '):
        group = line.split()[1]
    elif line.startswith('f ') and group == 'body':
        corners = []
        for tok in line.split()[1:]:
            p = tok.split('/')
            corners.append((int(p[0]) - 1, int(p[1]) - 1))
        faces.append(corners)
V = np.array(verts, dtype=np.float64)
UV = np.array(uvs, dtype=np.float64)


# ── 2. body shape: athletic young adult male ───────────────────────────────
def load_target(rel):
    path = os.path.join(DATA, 'targets', rel)
    d = np.zeros_like(V)
    for line in open(path):
        if not line.strip() or line.startswith('#'):
            continue
        p = line.split()
        d[int(p[0])] = [float(p[1]), float(p[2]), float(p[3])]
    return d


# RIDER_BODY=female builds the second body (public/models/rider-female.glb); same rig and kit fields
BODY = os.environ.get('RIDER_BODY', 'male')
g = 'female' if BODY == 'female' else 'male'
mix = {
    f'macrodetails/universal-{g}-young-averagemuscle-averageweight.target': 0.42,
    f'macrodetails/universal-{g}-young-averagemuscle-minweight.target': 0.18,
    f'macrodetails/universal-{g}-young-maxmuscle-averageweight.target': 0.28,
    f'macrodetails/universal-{g}-young-maxmuscle-minweight.target': 0.12,
    f'macrodetails/asian-{g}-young.target': 0.45,
    f'macrodetails/caucasian-{g}-young.target': 0.35,
    f'macrodetails/african-{g}-young.target': 0.20,
    f'macrodetails/proportions/{g}-young-averagemuscle-averageweight-idealproportions.target': 0.42,
    f'macrodetails/proportions/{g}-young-averagemuscle-minweight-idealproportions.target': 0.18,
    f'macrodetails/proportions/{g}-young-maxmuscle-averageweight-idealproportions.target': 0.28,
    f'macrodetails/proportions/{g}-young-maxmuscle-minweight-idealproportions.target': 0.12,
}
for rel, w in mix.items():
    try:
        V += load_target(rel) * w
    except FileNotFoundError:
        print('  (missing target, skipped)', rel)

# decimetres → metres, rotate 180° about Y so the rider faces -Z
V *= 0.1
V[:, 0] *= -1
V[:, 2] *= -1

# ── 3. skeleton ─────────────────────────────────────────────────────────────
skel = json.load(open(os.path.join(DATA, 'rigs/default.mhskel')))
jpos = {k: V[idx].mean(axis=0) for k, idx in skel['joints'].items()}
bones = skel['bones']
order = []


def visit(name):
    if name in order:
        return
    par = bones[name]['parent']
    if par:
        visit(par)
    order.append(name)


for b in bones:
    visit(b)
bidx = {b: i for i, b in enumerate(order)}
head = {b: jpos[bones[b]['head']] for b in order}
tail = {b: jpos[bones[b]['tail']] for b in order}

# ── 4. weights (top 4 per vertex) ───────────────────────────────────────────
wdata = json.load(open(os.path.join(DATA, 'rigs/default_weights.mhw')))['weights']
per = defaultdict(list)
for b, lst in wdata.items():
    if b not in bidx:
        continue
    for v, w in lst:
        per[v].append((w, bidx[b]))
NV = len(V)
J4 = np.zeros((NV, 4), dtype=np.uint8)
W4 = np.zeros((NV, 4), dtype=np.float32)
dominant = np.zeros(NV, dtype=np.int32)
for v in range(NV):
    lst = sorted(per.get(v, [(1.0, bidx['root'])]), reverse=True)[:4]
    s = sum(w for w, _ in lst) or 1.0
    for k, (w, j) in enumerate(lst):
        J4[v, k] = j
        W4[v, k] = w / s
    dominant[v] = lst[0][1]

# ── 5. normals (smooth over the whole body) ─────────────────────────────────
tris = []
for f in faces:
    for k in range(1, len(f) - 1):
        tris.append((f[0], f[k], f[k + 1]))


def vertex_normals(P, tri_vidx):
    N = np.zeros_like(P)
    a, b, c = P[tri_vidx[:, 0]], P[tri_vidx[:, 1]], P[tri_vidx[:, 2]]
    fn = np.cross(b - a, c - a)
    for k in range(3):
        np.add.at(N, tri_vidx[:, k], fn)
    n = np.linalg.norm(N, axis=1, keepdims=True)
    n[n == 0] = 1
    return N / n


TRI_V = np.array([[c[0] for c in t] for t in tris])
N = vertex_normals(V, TRI_V)

# ── 6. kit regions ──────────────────────────────────────────────────────────
name_of = {i: b for b, i in bidx.items()}
J = lambda b: head[b]  # noqa: E731
hipY = (J('upperleg01.L')[1] + J('upperleg01.R')[1]) / 2
ankleY = J('foot.L')[1]
eyeY = (J('eye.L')[1] + J('eye.R')[1]) / 2
headC = J('head')
neckBaseY = J('neck01')[1]


def seg_t(p, a, b):
    ab = b - a
    return float(np.dot(p - a, ab) / np.dot(ab, ab))


GROUPS = {
    'hand': ('wrist', 'metacarpal', 'finger'),
    'foot': ('foot', 'toe'),
    'arm': ('shoulder', 'upperarm', 'lowerarm'),
    'leg': ('upperleg', 'lowerleg'),
    'neck': ('neck',),
    'torso': ('root', 'pelvis', 'spine', 'clavicle', 'breast'),
}


def group_of(bname):
    for g, prefixes in GROUPS.items():
        if bname.startswith(prefixes):
            return g
    return 'head'


# limb membership by summed skin weights (robust), boundaries by planar cuts (clean)
GW = np.zeros((NV, 7))
GNAMES = list(GROUPS) + ['head']
for b, lst in wdata.items():
    if b not in bidx:
        continue
    gi = GNAMES.index(group_of(b))
    for v, w in lst:
        GW[v, gi] += w
VGROUP = [GNAMES[i] for i in GW.argmax(axis=1)]


def region(v):
    p = V[v]
    g = VGROUP[v]
    side = '.L' if (p[0] < 0) else '.R'  # model faces -Z after the flip: character's left is -X
    # make sure we use the joint on the same side as the vertex
    if np.sign(J('upperarm01.L')[0]) != np.sign(p[0]):
        side = '.R'
    else:
        side = '.L'
    if g == 'hand':
        b = name_of[dominant[v]]
        if b.startswith('finger') and not b.split('-')[1].startswith('1'):
            return 'skin'  # fingerless gloves
        if b.startswith('finger1'):
            return 'skin'  # thumb
        return 'glove'
    if g == 'foot':
        return 'sock'
    if g == 'leg':
        if p[1] < ankleY + 0.13:
            return 'sock'
        t = seg_t(p, J('upperleg01' + side), J('lowerleg01' + side))
        return 'shorts' if t < 0.74 else 'shortsBand' if t < 0.8 else 'skin'
    if g == 'arm':
        tf = seg_t(p, J('lowerarm01' + side), J('wrist' + side))
        if tf > 0.9:
            return 'glove'
        t = seg_t(p, J('upperarm01' + side), J('lowerarm01' + side))
        return 'jersey' if t < 0.44 else 'jerseyAccent' if t < 0.52 else 'skin'
    if g in ('torso', 'neck'):
        if p[1] > neckBaseY + 0.02:
            return 'skin'
        if p[1] > neckBaseY - 0.005:
            return 'jerseyAccent'
        if p[1] < hipY + 0.14:
            return 'shorts'
        return 'jersey'
    bname = name_of[dominant[v]]
    front = p[2] < headC[2] - 0.02
    if front and (bname.startswith('jaw') or p[1] < eyeY - 0.075) and not bname.startswith(('tongue', 'oris')):
        return 'beard'
    back = p[2] > headC[2] + 0.005
    if (p[1] > eyeY + 0.055) or (back and p[1] > eyeY - 0.045):
        return 'hair'
    return 'skin'



def smoothstep(e0, e1, x):
    t = min(max((x - e0) / (e1 - e0), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def side_of(p):
    return '.L' if np.sign(J('upperarm01.L')[0]) == np.sign(p[0]) else '.R'


def seg_len(a, b):
    return float(np.linalg.norm(J(b) - J(a)))


def kit_fields(v):
    """Signed distances in metres (positive = inside the garment). Interpolated per pixel."""
    p = V[v]
    g = VGROUP[v]
    sd = side_of(p)
    jersey = shorts = glove = sock = -0.2
    if g == 'torso' or g == 'neck':
        jersey = min(neckBaseY - 0.004 - p[1], p[1] - (hipY + 0.14))
        shorts = (hipY + 0.14) - p[1]
    elif g == 'arm':
        t = seg_t(p, J('upperarm01' + sd), J('lowerarm01' + sd))
        jersey = (0.5 - t) * seg_len('upperarm01' + sd, 'lowerarm01' + sd)
        tf = seg_t(p, J('lowerarm01' + sd), J('wrist' + sd))
        glove = (tf - 0.9) * seg_len('lowerarm01' + sd, 'wrist' + sd)
    elif g == 'leg':
        t = seg_t(p, J('upperleg01' + sd), J('lowerleg01' + sd))
        shorts = (0.78 - t) * seg_len('upperleg01' + sd, 'lowerleg01' + sd)
        sock = (ankleY + 0.13) - p[1]
    elif g == 'hand':
        wr, tip = J('wrist' + sd), J('finger3-1' + sd)
        fwd = tip - wr
        L = float(np.linalg.norm(fwd))
        glove = 0.2  # full-finger gloves (black & red, shaded in the material)
    elif g == 'foot':
        sock = 0.2
    hair = beard = -0.2
    if g == 'head':
        back = smoothstep(headC[2] - 0.02, headC[2] + 0.03, p[2])
        hair = p[1] - (eyeY + 0.055 - 0.1 * back)
        beard = min((eyeY - 0.07) - p[1], (headC[2] - 0.012) - p[2], p[1] - (eyeY - 0.155))
    hide = -0.2
    if g == 'foot' or (g == 'leg' and p[1] < ankleY + 0.1):
        hide = (ankleY + 0.03) - p[1] if g == 'leg' else 0.1
    return [jersey, shorts, glove, sock], [hair, beard, hide]


KIT0 = np.zeros((NV, 4), np.float32)
KIT1 = np.zeros((NV, 3), np.float32)
for v in range(NV):
    a, b = kit_fields(v)
    KIT0[v] = a
    KIT1[v] = b

# ── 7. shells grown from the surface ────────────────────────────────────────
is_head = np.array([name_of[d].startswith(('head', 'jaw', 'eye', 'levator', 'oris', 'temporalis', 'orbicularis', 'risorius', 'tongue', 'special', 'neck03')) or name_of[d] in ('head',) for d in dominant])


def helmet_sel(v):
    if not is_head[v]:
        return False
    p = V[v]
    backness = np.clip((p[2] - headC[2]) / 0.1 + 0.5, 0, 1)
    return p[1] > eyeY + 0.04 - 0.07 * backness


def glasses_sel(v):
    if not is_head[v]:
        return False
    p = V[v]
    return (eyeY - 0.028 < p[1] < eyeY + 0.022) and p[2] < headC[2] - 0.035 and abs(p[0]) < 0.088


def shoe_sel(v):
    b = name_of[dominant[v]]
    return b.startswith(('foot', 'toe')) or (b.startswith('lowerleg') and V[v][1] < ankleY + 0.045)


def build_shell(sel, offset, extra=None, smooth_iters=0):
    chosen = np.array([sel(v) for v in range(NV)])
    tri_arr = np.array([t for t in TRI_V if chosen[t].all()])
    P = V.copy()
    if smooth_iters:
        nbrs = defaultdict(set)
        for a, b, c in tri_arr:
            nbrs[a].update((b, c)); nbrs[b].update((a, c)); nbrs[c].update((a, b))
        used = list(nbrs)
        border = set()
        edge_count = Counter()
        for a, b, c in tri_arr:
            for e in ((a, b), (b, c), (c, a)):
                edge_count[tuple(sorted(e))] += 1
        for (a, b), n in edge_count.items():
            if n == 1:
                border.update((a, b))
        # Taubin smoothing: removes the toes without shrinking the foot
        nb = {v: list(nbrs[v]) for v in used}
        # strong Laplacian pass melts the toes; Taubin pass then evens the surface.
        # Shrinkage is compensated by the offset, and the bare foot is hidden in the shader.
        for it in range(smooth_iters * 3):
            lam = 0.6 if it < smooth_iters else (0.5 if it % 2 == 0 else -0.53)
            Q = P.copy()
            for v in used:
                if v in border:
                    continue
                Q[v] = P[v] + lam * (P[nb[v]].mean(axis=0) - P[v])
            P = Q
    SN = vertex_normals(P, tri_arr) if len(tri_arr) else N
    P = P + SN * offset
    if extra is not None:
        P = extra(P)
    return tri_arr, P


def helmet_shape(P):
    P = P.copy()
    back = np.clip((P[:, 2] - headC[2]) / 0.1, 0, 1)
    P[:, 2] += 0.03 * back ** 1.5  # aero tail
    P[:, 1] += 0.008
    return P


shells = {

}

# ── 8. primitives ───────────────────────────────────────────────────────────
prims = []  # (material, positions, normals, uvs|None, joints, weights, indices)

remap = {}
pos, nor, tex, jj, ww, k0, k1, ind = [], [], [], [], [], [], [], []
for t in tris:
    for (v, vt) in t:
        key = (v, vt)
        if key not in remap:
            remap[key] = len(pos)
            pos.append(V[v]); nor.append(N[v]); tex.append([UV[vt][0], 1 - UV[vt][1]])
            jj.append(J4[v]); ww.append(W4[v]); k0.append(KIT0[v]); k1.append(KIT1[v])
        ind.append(remap[key])
prims.append(('body', np.array(pos, np.float32), np.array(nor, np.float32), np.array(tex, np.float32), np.array(jj, np.uint8), np.array(ww, np.float32), np.array(ind, np.uint32), np.array(k0, np.float32), np.array(k1, np.float32)))

# shoes: convex hull of each foot = a clean shoe last that fully covers the foot
from scipy.spatial import ConvexHull  # noqa: E402

shoe_tris = []
for sgn in (-1, 1):
    cand = [v for v in range(NV) if shoe_sel(v) and np.sign(V[v][0]) == sgn]
    hull = ConvexHull(V[cand])
    for simplex, eq in zip(hull.simplices, hull.equations):
        a, b, c = [cand[i] for i in simplex]
        if np.dot(np.cross(V[b] - V[a], V[c] - V[a]), eq[:3]) < 0:
            b, c = c, b
        shoe_tris.append((a, b, c))
shoe_tris = np.array(shoe_tris)
# subdivide the hull twice (weights interpolated) and round it off → smooth shoe
used = np.unique(shoe_tris)
lut = {v: i for i, v in enumerate(used)}
SP = [V[v].copy() for v in used]
SW = []
for v in used:
    d = np.zeros(len(order))
    for k in range(4):
        d[J4[v, k]] += W4[v, k]
    SW.append(d)
ST = [tuple(lut[v] for v in t) for t in shoe_tris]
for _ in range(2):
    mid = {}

    def m(i, j):
        key = (min(i, j), max(i, j))
        if key not in mid:
            mid[key] = len(SP)
            SP.append((SP[i] + SP[j]) / 2)
            SW.append((SW[i] + SW[j]) / 2)
        return mid[key]
    NT = []
    for a_, b_, c_ in ST:
        ab, bc, ca = m(a_, b_), m(b_, c_), m(c_, a_)
        NT += [(a_, ab, ca), (ab, b_, bc), (ca, bc, c_), (ab, bc, ca)]
    ST = NT
SP = np.array(SP)
ST = np.array(ST)
nbrs = defaultdict(set)
for a_, b_, c_ in ST:
    nbrs[a_].update((b_, c_)); nbrs[b_].update((a_, c_)); nbrs[c_].update((a_, b_))
nb = [list(nbrs[i]) for i in range(len(SP))]
for it in range(16):
    lam = 0.5 if it % 2 == 0 else -0.53
    SP = SP + lam * (np.array([SP[n].mean(axis=0) for n in nb]) - SP)
SN = vertex_normals(SP, ST)
SP = SP + SN * 0.006
SW = np.array(SW)
SJ4 = np.argsort(-SW, axis=1)[:, :4].astype(np.uint8)
SW4 = np.take_along_axis(SW, SJ4.astype(np.int64), axis=1).astype(np.float32)
SW4 /= SW4.sum(axis=1, keepdims=True)
footMin = SP[:, 1].min()
cy = SP[ST][:, :, 1].mean(axis=1)
SN = vertex_normals(SP, ST)
for name, sel in (('soles', cy < footMin + 0.013), ('shoes', cy >= footMin + 0.013)):
    tsel = ST[sel]
    u = np.unique(tsel)
    rm = {v: i for i, v in enumerate(u)}
    ind = np.array([rm[v] for v in tsel.reshape(-1)], np.uint32)
    prims.append((name, SP[u].astype(np.float32), SN[u].astype(np.float32), None, SJ4[u], SW4[u], ind, None, None))
shells.pop('shoes', None)

if 'shoes' in shells:
    tri_arr, P = shells.pop('shoes')
    footMin = P[np.unique(tri_arr)][:, 1].min()
    cy = P[tri_arr][:, :, 1].mean(axis=1)
    shells['soles'] = (tri_arr[cy < footMin + 0.016], P)
    shells['shoes'] = (tri_arr[cy >= footMin + 0.016], P)
for name, (tri_arr, P) in shells.items():
    if not len(tri_arr):
        print('  empty shell', name)
        continue
    used = np.unique(tri_arr)
    remap = {v: i for i, v in enumerate(used)}
    SN = vertex_normals(P, tri_arr)
    ind = np.array([remap[v] for v in tri_arr.reshape(-1)], np.uint32)
    prims.append((name, P[used].astype(np.float32), SN[used].astype(np.float32), None, J4[used], W4[used], ind, None, None))

# ── 9. write GLB ────────────────────────────────────────────────────────────
MATS = {
    'body': ([0.6, 0.42, 0.3, 1], 0.0, 0.55),
    'skin': ([0.66, 0.44, 0.31, 1], 0.0, 0.55),
    'hair': ([0.05, 0.04, 0.035, 1], 0.0, 0.7),
    'jersey': ([0.89, 0.14, 0.1, 1], 0.0, 0.62),
    'jerseyAccent': ([0.07, 0.07, 0.08, 1], 0.0, 0.6),
    'shorts': ([0.03, 0.03, 0.035, 1], 0.0, 0.55),
    'shortsBand': ([0.89, 0.14, 0.1, 1], 0.0, 0.5),
    'glove': ([0.08, 0.08, 0.09, 1], 0.0, 0.6),
    'sock': ([0.92, 0.92, 0.9, 1], 0.0, 0.8),
    'shoes': ([0.95, 0.95, 0.96, 1], 0.0, 0.35),
    'soles': ([0.06, 0.06, 0.07, 1], 0.0, 0.5),
    'beard': ([0.12, 0.08, 0.06, 1], 0.0, 0.9),
    'helmet': ([0.96, 0.96, 0.97, 1], 0.0, 0.25),
    'glasses': ([0.02, 0.02, 0.025, 1], 0.6, 0.08),
}

buf = bytearray()
views, accessors = [], []


def add_view(data, target=None):
    while len(buf) % 4:
        buf.append(0)
    off = len(buf)
    buf.extend(data)
    v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
    if target:
        v['target'] = target
    views.append(v)
    return len(views) - 1


def add_acc(arr, ctype, typ, target=None, minmax=False, normalized=False):
    view = add_view(arr.tobytes(), target)
    a = {'bufferView': view, 'componentType': ctype, 'count': int(arr.shape[0]), 'type': typ}
    if normalized:
        a['normalized'] = True
    if minmax:
        a['min'] = arr.min(axis=0).tolist()
        a['max'] = arr.max(axis=0).tolist()
    accessors.append(a)
    return len(accessors) - 1


materials, mat_index = [], {}
for m, (c, met, rough) in MATS.items():
    mat_index[m] = len(materials)
    mat = {'name': m, 'pbrMetallicRoughness': {'baseColorFactor': c, 'metallicFactor': met, 'roughnessFactor': rough}}
    if m in ('helmet', 'glasses'):
        mat['doubleSided'] = True
    materials.append(mat)

primitives = []
for (m, pos, nor, tex, jj, ww, ind, k0, k1) in prims:
    attrs = {
        'POSITION': add_acc(pos, 5126, 'VEC3', 34962, minmax=True),
        'NORMAL': add_acc(nor, 5126, 'VEC3', 34962),
        'JOINTS_0': add_acc(jj, 5121, 'VEC4', 34962),
        'WEIGHTS_0': add_acc(ww, 5126, 'VEC4', 34962),
    }
    if tex is not None:
        attrs['TEXCOORD_0'] = add_acc(tex, 5126, 'VEC2', 34962)
    if k0 is not None:
        attrs['_KIT0'] = add_acc(k0, 5126, 'VEC4', 34962)
        attrs['_KIT1'] = add_acc(k1, 5126, 'VEC3', 34962)
    primitives.append({'attributes': attrs, 'indices': add_acc(ind, 5125, 'SCALAR', 34963), 'material': mat_index[m]})

# bone nodes: identity rotation, translation relative to parent head
nodes = []
for b in order:
    par = bones[b]['parent']
    t = head[b] - (head[par] if par else 0)
    nodes.append({'name': b, 'translation': [float(x) for x in t]})
for b in order:
    kids = [bidx[c] for c in order if bones[c]['parent'] == b]
    if kids:
        nodes[bidx[b]]['children'] = kids
ibm = np.zeros((len(order), 16), np.float32)
for b, i in bidx.items():
    m = np.eye(4, dtype=np.float32)
    m[:3, 3] = -head[b]
    ibm[i] = m.T.reshape(-1)  # column-major
ibm_acc = add_acc(ibm, 5126, 'MAT4')

# bone tails as extras (handy for IK lengths)
headPts = V[[v for v in range(NV) if is_head[v] and V[v][1] > eyeY - 0.01]]
hmin, hmax = headPts.min(axis=0), headPts.max(axis=0)
headFit = {
    'center': [float(x) for x in (hmin + hmax) / 2],
    'radii': [float(x) for x in (hmax - hmin) / 2],
    'eyes': [float(x) for x in (J('eye.L') + J('eye.R')) / 2],
    'eyeSpan': float(abs(J('eye.L')[0] - J('eye.R')[0])),
}
extras = {'headFit': headFit, 'tails': {b: [float(x) for x in tail[b]] for b in order}, 'source': 'MakeHuman (CC0) base mesh, rig and targets'}

mesh_node = len(nodes)
nodes.append({'name': 'RiderBody', 'mesh': 0, 'skin': 0})
root_node = len(nodes)
nodes.append({'name': 'Rider', 'children': [bidx['root'], mesh_node], 'extras': extras})

gltf = {
    'asset': {'version': '2.0', 'generator': 'TI Cycles build-rider.py', 'copyright': 'Built from MakeHuman CC0 assets'},
    'scene': 0,
    'scenes': [{'nodes': [root_node]}],
    'nodes': nodes,
    'meshes': [{'name': 'RiderBody', 'primitives': primitives}],
    'skins': [{'joints': list(range(len(order))), 'inverseBindMatrices': ibm_acc, 'skeleton': bidx['root']}],
    'materials': materials,
    'accessors': accessors,
    'bufferViews': views,
    'buffers': [{'byteLength': len(buf)}],
}
js = json.dumps(gltf, separators=(',', ':')).encode()
while len(js) % 4:
    js += b' '
while len(buf) % 4:
    buf.append(0)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf))
glb += struct.pack('<II', len(js), 0x4E4F534A) + js
glb += struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
open(OUT, 'wb').write(glb)

height = V[:, 1].max() - V[:, 1].min()
print(f'wrote {OUT}: {len(glb) / 1e6:.2f} MB, {len(order)} bones, height {height:.2f} m')

print('shells:', {k: len(v[0]) for k, v in shells.items()})
