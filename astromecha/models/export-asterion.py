import bpy as b
from pathlib import Path
s=b.context.scene;s.frame_set(1)
src=[o for o in s.objects if o.type in ('MESH','CURVE','EMPTY','ARMATURE') and not o.hide_render]
b.ops.object.select_all(action='DESELECT')
for o in src:
    o.hide_set(False)
    if o.visible_get():o.select_set(True)
# This is a seated, static review export. Use explicit Principled fallbacks
# for linked colors; the .blend remains the authoritative material and rig.
for m in b.data.materials:
    if not m.use_nodes:continue
    t=m.node_tree;n=next((n for n in t.nodes if n.type=='BSDF_PRINCIPLED'),None)
    if not n:continue
    rgba=tuple(m.diffuse_color)
    ramp=next((n for n in t.nodes if n.type=='VALTORGB'),None)
    if ramp and n.inputs['Base Color'].is_linked:rgba=tuple(ramp.color_ramp.evaluate(.52))
    for link in list(n.inputs['Base Color'].links):t.links.remove(link)
    n.inputs['Base Color'].default_value=rgba
b.ops.export_scene.gltf(filepath=str(Path('site/assets/asterion.glb').absolute()),export_format='GLB',
    use_selection=True,export_animations=False,export_materials='EXPORT')
