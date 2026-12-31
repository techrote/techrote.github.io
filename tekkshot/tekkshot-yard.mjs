/** First editable movement witness: a flat ground-drive yard, not a city district. */
export const yard=Object.freeze({
  name:'Switchyard // movement calibration',mode:'lab',spawn:[0,16.01,300],yaw:0,launch:0,killY:-150,
  objects:[
    {id:'yard-floor',kind:'floor',pos:[0,-16,0],size:[5200,32,7600],color:0x778ca0},
    {id:'north-wall',kind:'wall',pos:[0,130,-3800],size:[5200,260,32],color:0x656b77},
    {id:'south-wall',kind:'wall',pos:[0,130,3800],size:[5200,260,32],color:0x656b77},
    {id:'east-wall',kind:'wall',pos:[2600,130,0],size:[32,260,7600],color:0x656b77},
    {id:'west-wall',kind:'wall',pos:[-2600,130,0],size:[32,260,7600],color:0x656b77},
    {id:'low-hop',kind:'platform',pos:[0,14,-1000],size:[400,28,130],color:0xbca46c},
    {id:'left-pillar',kind:'wall',pos:[-450,120,-1000],size:[64,240,64],color:0x9c7a58},
    {id:'right-pillar',kind:'wall',pos:[450,120,-1000],size:[64,240,64],color:0x9c7a58},
    {id:'left-low-hop',kind:'platform',pos:[-900,16,-1800],size:[300,32,120],color:0x9c966e},
    {id:'right-deck',kind:'platform',pos:[900,24,-2400],size:[340,48,200],color:0x979da4}
  ]
});
