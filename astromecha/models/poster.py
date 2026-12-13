import bpy as b, sys
from pathlib import Path
from mathutils import Vector
key=sys.argv[-1]
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=str(Path('site/assets/'+key+'.glb').absolute()))
s=b.context.scene
mesh=[o for o in s.objects if o.type=='MESH' and not o.hide_render]
vv=[o.matrix_world@Vector(p) for o in mesh for p in o.bound_box]
low=Vector(tuple(min(x[i] for x in vv) for i in range(3))); hi=Vector(tuple(max(x[i] for x in vv) for i in range(3)))
center=(low+hi)*.5; radius=max((x-center).length for x in vv)
s.render.engine='CYCLES'; s.cycles.samples=24;s.cycles.use_denoising=False
b.ops.object.camera_add(location=center+Vector((3.7,-4.4,2.7)).normalized()*radius*3.8)
cam=b.context.object;s.camera=cam;cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=radius*(2.48 if key=='asterion' else 2.15)
def light(v,c,e,z):
    b.ops.object.light_add(type='AREA',location=center+Vector(v)*radius);o=b.context.object
    o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler()
    o.data.color=c;o.data.energy=e*radius**2;o.data.shape='DISK';o.data.size=z*radius
light((1,-2,3),(.86,.95,1),1250,2.1);light((-2,-.7,1),(1,.72,.47),850,1.8);light((.1,2,1.4),(.45,.7,1),1200,1.6)
s.world=b.data.worlds.new('Muted dock');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.23,.26,.31,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.5
s.render.film_transparent=True;s.render.resolution_x=960;s.render.resolution_y=680;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
s.render.filepath=str(Path(key+'-poster.png').absolute())
b.ops.render.render(write_still=True)
print('GALLERY_MESHES',key,len(mesh),low,hi)
