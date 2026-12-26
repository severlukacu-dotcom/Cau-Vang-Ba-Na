import * as T from 'three'
import { V, sin, cos, tau, rng, canvas, texture } from './art'
import { point, radius } from './bridge'
export const guests = 54
const rand = rng(70401)
const outfits = [
  '#ffefe2',
  '#164753',
  '#db3123',
  '#1a2438',
  '#f6b332',
  '#f4f1ef',
  '#749fa9',
  '#9d3251',
  '#ca7151',
  '#37496b',
  '#ffddbd',
  '#216b6c',
  '#e8f4f4',
  '#a62e21',
]
const jeans = ['#202a3a', '#525c6c', '#3d6282', '#bca488', '#222632', '#465465']
const skin = ['#cb885b', '#efb489', '#df996b', '#d89d75', '#f1be94']
const lane = 0.739,
  end = 75.44,
  bend = lane * Math.PI,
  length = 4 * end + 2 * bend
const choices = Array.from({ length: guests }, (_, i) => {
  const tint = (palette: string[]) => new T.Color(palette[Math.floor(rand() * palette.length)])
  let scale = 0.91 + rand() * 0.137
  const group = (i * 5 + Math.floor(i / 6) * 2) % 6
  if (group === 2) scale *= 0.934
  const s = (i * length) / guests + 1.66 * sin(i * 2.91) + rand() * 0.6
  return {
    group,
    offset: s,
    step: 1.27 * scale,
    phase: tau * rand(),
    side: 0,
    scale,
    shirt: tint(outfits),
    trousers: tint(jeans),
    skin: tint(skin),
    id: i,
  }
})
// The two straight lanes in deck coordinates are joined by semicircular turns.
// All pedestrians keep their order, even after many laps.
export function path(m: number) {
  const u = ((m % length) + length) % length
  let s: number, v: number, bearing: number
  if (u < 2 * end) {
    s = -end + u
    v = -lane
    bearing = 0
  } else if (u < 2 * end + bend) {
    const a = (u - 2 * end) / lane
    s = end + lane * sin(a)
    v = -lane * cos(a)
    bearing = a
  } else if (u < 4 * end + bend) {
    s = 3 * end + bend - u
    v = lane
    bearing = Math.PI
  } else {
    const a = (u - 4 * end - bend) / lane
    s = -end - lane * sin(a)
    v = lane * cos(a)
    bearing = Math.PI + a
  }
  v += 0.082 * sin(0.185 * s) * Math.min(1, Math.max(0, (end - Math.abs(s)) * 0.46))
  return { s, v, bearing: bearing + s / radius }
}
// Cross sections are in metres. Body faces +X, Z is the shoulder axis.
type Section = [number, number, number, number?, number?]
function pedestrian(style: number, near: boolean) {
  const vs: number[] = [],
    idx: number[] = [],
    rgb: number[] = [],
    tags: number[] = []
  const dress = style === 1 || style === 4,
    cap = style === 0 || style === 5,
    pack = style === 0 || style === 3 || style === 2
  const hair = style === 5 ? '#4a3020' : '#1c181a'
  function loft(tint: string, bone: number, rings: Section[], sides = near ? 16 : 6) {
    let pigment = ['skin', 'shirt', 'legs'].indexOf(tint) + 1
    if (near && pigment === 2 && (style === 2 || style === 5) && bone === 0 && rings.length >= 6)
      pigment = 4
    const color = new T.Color(pigment ? '#ffffff' : tint)
    const start = vs.length / 3
    if (near && bone === 0 && rings[0][0] > 1.49) bone = 11
    if (near && bone === 0 && rings[0][0] < 0.6) bone = 12
    for (let j = 0; j < rings.length; j++) {
      const [y, rx, rz, x = 0, z = 0] = rings[j]
      for (let k = 0; k < sides; k++) {
        const th = (k * tau) / sides
        const drape = (pigment === 2 || pigment === 3) && near
        const fold = drape
          ? 0.038 * Math.sin(7 * th + 9 * y + style) + 0.022 * Math.sin(11 * th - 21 * y)
          : 0
        const shade = 1 + fold * 2.8 - (pigment === 1 && y < 1.56 && y > 1.44 ? 0.26 : 0)
        vs.push(x + rx * cos(th) * (1 + fold), y, z + rz * sin(th) * (1 + fold))
        rgb.push(color.r * shade, color.g * shade, color.b * shade)
        tags.push(bone, pigment)
        if (j) {
          const m = start + j * sides + k,
            n = start + j * sides + ((k + 1) % sides)
          idx.push(m - sides, m, n, n, n - sides, m - sides)
        }
      }
    }
    let last = start + sides * (rings.length - 1)
    for (let j = 1; j < sides - 1; j++)
      idx.push(start, start + j, start + j + 1, last, last + j + 1, last + j)
  }
  function oval(
    tint: string,
    bone: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    seg = 7,
  ) {
    loft(
      tint,
      bone,
      [
        [y - h, w * 0.29, d * 0.29, x, z],
        [y - h * 0.46, w * 0.93, d * 0.93, x, z],
        [y + h * 0.3, w, d, x, z],
        [y + h * 0.88, w * 0.54, d * 0.54, x, z],
        [y + h, 0.01 * w, 0.01 * d, x, z],
      ],
      seg,
    )
  }
  const w = dress ? 0.164 : 0.193
  loft('shirt', 0, [
    [0.869, 0.158, w * 1.055],
    [1.003, 0.155, w * 1.03],
    [1.125, 0.111, w * 0.784, 0.012],
    [1.308, 0.142, w, 0.021],
    [1.41, 0.1, w * 1.096, 0.022],
    [1.481, 0.064, 0.085, 0.026],
  ])
  loft(
    'skin',
    0,
    [
      [1.435, 0.066, 0.066, 0.03],
      [1.576, 0.063, 0.062, 0.047],
    ],
    6,
  )
  if (near) {
    loft('skin', 11, [
      [1.507, 0.033, 0.032, 0.095],
      [1.517, 0.058, 0.049, 0.083],
      [1.546, 0.084, 0.073, 0.059],
      [1.577, 0.102, 0.082, 0.045],
      [1.606, 0.111, 0.09, 0.04],
      [1.625, 0.109, 0.089, 0.038],
      [1.649, 0.113, 0.091, 0.038],
      [1.689, 0.104, 0.089, 0.038],
      [1.721, 0.087, 0.078, 0.034],
      [1.747, 0.055, 0.061, 0.024],
    ])
    // Individual facial planes, eyelids, nostrils, cheeks and lips.
    loft(
      'skin',
      11,
      [
        [1.579, 0.009, 0.013, 0.15],
        [1.59, 0.018, 0.016, 0.151],
        [1.598, 0.017, 0.012, 0.154],
        [1.635, 0.006, 0.009, 0.148],
        [1.644, 0.005, 0.009, 0.144],
      ],
      10,
    )
    const lips = dress ? '#ae5247' : '#98564c'
    oval(lips, 11, 0.148, 1.554, 0, 0.0045, 0.0047, 0.023, 12)
    oval('#693932', 11, 0.152, 1.557, 0, 0.002, 0.0016, 0.022, 10)
    for (const side of [-1, 1]) {
      oval('skin', 11, 0.02, 1.605, side * 0.09, 0.019, 0.031, 0.013, 9)
      oval('#aa6750', 11, 0.022, 1.605, side * 0.101, 0.009, 0.019, 0.004, 8)
      oval('#753d32', 11, 0.161, 1.585, side * 0.008, 0.002, 0.002, 0.003)
      if (dress) oval('#d9ae55', 11, 0.022, 1.569, side * 0.097, 0.006, 0.01, 0.006)
      if (cap || style === 3) {
        oval('#342422', 11, 0.154, 1.625, side * 0.043, 0.01, 0.029, 0.044, 14)
        oval('#1c222a', 11, 0.16, 1.625, side * 0.043, 0.009, 0.025, 0.039, 13)
        oval('#8a989d', 11, 0.167, 1.637, side * 0.041, 0.002, 0.003, 0.021)
        oval('#372923', 11, 0.086, 1.633, side * 0.086, 0.071, 0.004, 0.006)
        oval('#946839', 11, 0.161, 1.631, 0, 0.004, 0.004, 0.014)
      } else {
        const z = side * 0.034
        oval('#e8c7ab', 11, 0.14, 1.621, z, 0.0065, 0.0064, 0.0165, 12)
        oval('#3a231e', 11, 0.146, 1.621, z, 0.003, 0.006, 0.0065, 9)
        oval('#fdf1e2', 11, 0.149, 1.623, z + 0.002, 0.0008, 0.0015, 0.0015)
        oval(hair, 11, 0.144, 1.628, z, 0.003, 0.0019, 0.016, 12)
        oval(hair, 11, 0.145, 1.641, z, 0.004, 0.004, 0.02, 10)
      }
      oval(hair, 11, 0.034, 1.654, 0.083 * side, 0.046, 0.025, 0.013)
    }
    if (style === 2 || dress) {
      for (let k = 0; k < 8; k++) {
        const a = k * 0.29 - 1.02
        oval(
          k % 3 ? '#231919' : '#39251f',
          11,
          0.043 + 0.089 * cos(a),
          1.699 + 0.009 * k,
          0.077 * sin(a),
          0.026,
          0.034,
          0.032,
        )
      }
    }
    loft(
      dress ? '#e0aa69' : 'shirt',
      0,
      [
        [1.454, 0.081, 0.09, 0.026],
        [1.487, 0.076, 0.082, 0.027],
      ],
      12,
    )
  } else
    loft('skin', 0, [
      [1.512, 0.047, 0.051, 0.085],
      [1.555, 0.096, 0.08, 0.051],
      [1.64, 0.108, 0.091, 0.042],
      [1.7, 0.098, 0.085, 0.036],
      [1.754, 0.047, 0.057, 0.031],
    ])
  loft(hair, 0, [
    [1.542, 0.058, 0.066, -0.018],
    [1.631, 0.088, 0.097, 0.006],
    [1.693, cap ? 0.1 : 0.122, 0.097, 0.032],
    [1.75, cap ? 0.062 : 0.093, cap ? 0.06 : 0.082, 0.027],
    [1.777, 0.042, 0.041, 0.019],
  ])
  if (dress || style === 3) oval(hair, 0, -0.081, 1.531, 0, 0.071, 0.173, 0.079)
  if (cap) {
    loft(
      style === 5 ? '#dfb162' : '#ebe5cb',
      0,
      [
        [1.672, 0.139, 0.117, 0.019],
        [1.735, 0.12, 0.106, 0.017],
        [1.771, 0.084, 0.078, 0.016],
        [1.79, 0.043, 0.044, 0.017],
      ],
      8,
    )
    loft(
      style === 5 ? '#dbad6d' : '#eae1d4',
      0,
      [
        [1.682, 0.124, 0.104, 0.114],
        [1.698, 0.134, 0.109, 0.11],
      ],
      8,
    )
  } else if (style === 4) {
    loft(
      '#eaca83',
      0,
      [
        [1.67, 0.257, 0.257, 0.03],
        [1.684, 0.261, 0.261, 0.03],
        [1.852, 0.012, 0.012, 0.03],
      ],
      14,
    )
  } else if (style === 1) {
    loft(
      '#c99060',
      0,
      [
        [1.683, 0.205, 0.205, 0.04],
        [1.701, 0.209, 0.209, 0.04],
        [1.712, 0.135, 0.13, 0.04],
        [1.78, 0.113, 0.119, 0.04],
        [1.81, 0.09, 0.095, 0.04],
      ],
      12,
    )
    loft(
      '#6a3322',
      0,
      [
        [1.714, 0.136, 0.131, 0.04],
        [1.734, 0.132, 0.13, 0.04],
      ],
      12,
    )
  }
  if (near) {
    if (style === 4) {
      loft(
        '#bc8053',
        11,
        [
          [1.666, 0.258, 0.258, 0.03],
          [1.674, 0.262, 0.262, 0.03],
        ],
        36,
      )
      for (let j = 0; j < 6; j++) {
        const r = 0.233 - j * 0.036,
          y = 1.684 + (0.26 - r) * 0.674
        loft(
          '#d6a95a',
          11,
          [
            [y - 0.002, r + 0.004, r + 0.004, 0.03],
            [y + 0.002, r + 0.004, r + 0.004, 0.03],
          ],
          32,
        )
      }
    }
    if (!dress) {
      loft('legs', 0, [
        [0.826, 0.139, w * 0.91],
        [0.901, 0.141, w * 0.955],
        [0.953, 0.138, w * 0.93],
      ])
      loft('shirt', 0, [
        [0.873, 0.158, w * 1.038],
        [0.89, 0.159, w * 1.045],
        [0.906, 0.155, w * 1.03],
      ])
    } else {
      loft('#7e523b', 0, [
        [1.054, 0.138, 0.166, 0.008],
        [1.088, 0.134, 0.163, 0.01],
      ])
      oval('#e2ae5e', 0, 0.142, 1.072, 0, 0.012, 0.023, 0.035)
    }
    if (style === 3 || style === 1) {
      // Camera with leather strap
      for (let side of [-1, 1])
        loft(
          '#4a3324',
          0,
          [
            [1.131, 0.007, 0.011, 0.137, 0.045 * side],
            [1.305, 0.01, 0.01, 0.158, 0.062 * side],
            [1.469, 0.012, 0.01, 0.069, 0.083 * side],
          ],
          6,
        )
      loft(
        '#222328',
        0,
        [
          [1.083, 0.035, 0.079, 0.151],
          [1.174, 0.035, 0.079, 0.151],
        ],
        10,
      )
      oval('#11131b', 0, 0.196, 1.128, 0, 0.043, 0.042, 0.044, 12)
      oval('#465669', 0, 0.234, 1.128, 0, 0.009, 0.025, 0.028, 12)
    }
    if (style === 4 || style === 3) {
      for (const side of [-1, 1]) oval(hair, 11, -0.049, 1.509, 0.071 * side, 0.051, 0.154, 0.038, 12)
    }
  }
  if (pack) {
    const cloth = style === 3 ? '#aa6b38' : '#24323a'
    loft(
      cloth,
      0,
      [
        [0.985, 0.06, 0.118, -0.177],
        [1.04, 0.098, 0.16, -0.173],
        [1.327, 0.084, 0.146, -0.152],
        [1.418, 0.057, 0.117, -0.127],
      ],
      8,
    )
    if (near) {
      loft(
        style === 3 ? '#88532e' : '#374551',
        0,
        [
          [1.027, 0.036, 0.102, -0.243],
          [1.101, 0.056, 0.135, -0.239],
          [1.188, 0.049, 0.131, -0.237],
          [1.201, 0.034, 0.117, -0.237],
        ],
        12,
      )
      loft(
        '#161923',
        0,
        [
          [1.164, 0.053, 0.133, -0.238],
          [1.174, 0.053, 0.135, -0.238],
        ],
        12,
      )
      oval('#bd8b58', 0, -0.264, 1.258, 0, 0.013, 0.024, 0.041, 10)
      for (let s of [-1, 1])
        loft(
          cloth,
          0,
          [
            [1.106, 0.02, 0.024, 0.049, 0.145 * s],
            [1.322, 0.025, 0.024, 0.135, 0.116 * s],
            [1.429, 0.026, 0.022, 0.075, 0.135 * s],
            [1.463, 0.056, 0.022, 0, 0.136 * s],
          ],
          5,
        )
    }
  }
  if (dress)
    loft('shirt', 0, [
      [0.586, 0.208, 0.239],
      [0.73, 0.164, 0.207],
      [0.91, 0.149, 0.172],
      [1.071, 0.125, 0.143, 0.011],
    ])
  for (let side of [-1, 1]) {
    const j = side === -1 ? 1 : 6,
      z = side * 0.091
    const short = style === 5
    const pants = dress || short ? 'skin' : 'legs'
    loft(short ? 'legs' : pants, j, [
      [0.485, 0.064, 0.066, 0, z],
      [0.563, 0.078, 0.072, 0, z],
      [0.833, 0.095, 0.086, 0, z],
      [0.939, 0.087, 0.081, 0, z],
    ])
    loft(pants, j + 1, [
      [0.095, 0.046, 0.041, 0, z],
      [0.263, 0.059, 0.052, -0.009, z],
      [0.382, 0.069, 0.059, -0.016, z],
      [0.52, 0.062, 0.061, 0, z],
    ])
    loft(
      style === 3 ? '#302119' : '#f6f0df',
      j + 2,
      [
        [0.009, 0.127, 0.061, 0.057, z],
        [0.057, 0.134, 0.062, 0.057, z],
        [0.08, 0.111, 0.056, 0.036, z],
        [0.126, 0.066, 0.051, 0, z],
      ],
      near ? 8 : 5,
    )
    if (near) {
      loft(
        '#dcd9d0',
        j + 2,
        [
          [0.006, 0.138, 0.064, 0.058, z],
          [0.031, 0.14, 0.065, 0.058, z],
        ],
        12,
      )
      for (let n = 0; n < 3; n++)
        oval('#95918a', j + 2, 0.068 + n * 0.018, 0.105 - n * 0.006, z, 0.005, 0.006, 0.041)
    }
    const at = side * (w + 0.026)
    loft('skin', j + 3, [
      [1.082, 0.046, 0.046, 0.025, at],
      [1.368, 0.056, 0.057, 0.025, at],
    ])
    loft('shirt', j + 3, [
      [style === 4 ? 1.088 : 1.21, 0.067, 0.066, 0.025, at],
      [1.35, 0.072, 0.074, 0.026, at],
      [1.427, 0.058, 0.058, 0.029, at],
      [1.449, 0.028, 0.036, 0.033, at],
    ])
    loft(style === 4 ? 'shirt' : 'skin', j + 4, [
      [0.838, 0.03, 0.031, 0.025, at],
      [1.022, 0.044, 0.043, 0.025, at],
      [1.118, 0.049, 0.046, 0.025, at],
    ])
    oval('skin', j + 4, 0.033, 0.798, at, 0.039, 0.065, 0.025, near ? 10 : 5)
    if (near) {
      oval('skin', j + 4, 0.067, 0.786, at - side * 0.013, 0.015, 0.039, 0.014)
      for (let n = 0; n < 4; n++)
        oval(
          'skin',
          j + 4,
          0.007 + n * 0.017,
          0.743 + Math.abs(n - 2) * 0.009,
          at - side * 0.006,
          0.009,
          0.037,
          0.013,
          6,
        )
      if (side === 1) {
        loft(
          '#483931',
          j + 4,
          [
            [0.858, 0.036, 0.036, 0.027, at],
            [0.88, 0.037, 0.038, 0.027, at],
          ],
          10,
        )
        oval('#191f2b', j + 4, 0.027, 0.869, at + 0.038, 0.019, 0.02, 0.007)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vs, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.setAttribute('joint', new T.Float32BufferAttribute(tags, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}
export function visitors(scene: T.Scene) {
  const cloth = new T.MeshLambertMaterial({ vertexColors: true })
  const timer = { value: 0 }
  cloth.onBeforeCompile = (s) => {
    s.uniforms.seconds = timer
    s.fragmentShader =
      'varying float jersey;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      if(jersey>1.14 && jersey<1.335){
        float line=abs(fract((jersey-1.14)*15.4)-.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.91,.825,.681),1.-smoothstep(.077,.14,line));
      }
    `,
      )
    s.vertexShader =
      `
    varying float jersey;
    uniform float seconds;
    attribute vec2 joint;
    attribute vec3 complexion, fabric, trousers;
    attribute vec2 gait;
    mat2 rotate2(float a){float c=cos(a),v=sin(a);return mat2(c,v,-v,c);}
    ` + s.vertexShader
    s.vertexShader = s.vertexShader
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
    jersey=joint.y>3.5?position.y:0.;
    if(joint.y>.5)vColor.rgb*=joint.y<1.5?complexion:((joint.y<2.5||joint.y>3.5)?fabric:trousers);
  `,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `
    #include <beginnormal_vertex>
    float f=fract(seconds*1.19/gait.x+gait.y);
    float bounce=-.018*cos(12.56637*f)-.033;
    vec2 from=vec2(0.,.94),to=from+vec2(0.,bounce);
    float turn=.022*sin(f*6.28318);
    float swing=fract(f+step(5.5,joint.x)*.5);
    float u=clamp((swing-.5)*2.,0.,1.);
    float travel=mix(.5-2.*swing,-.5+u-sin(6.28318*u)*.15915,step(.5,swing));
    float lift=.097*sin(u*3.14159)*(1.+.31*cos(3.14159*u));
    float dx=travel*.635;
    float dy=to.y-.093-lift;
    float dist=clamp(length(vec2(dx,dy)),.06,.88);
    float a=atan(dx,dy);
    float bend=acos(clamp(dist/.88,0.,1.));
    float upper=a+bend;
    float part=mod(joint.x-1.,5.);
    if(joint.x>.5 && joint.x<10.5){
     if(part<.5) turn=upper;
     else if(part<1.5){
        from=vec2(0.,.5);
        to+=rotate2(upper)*vec2(0.,-.44);
        turn=a-bend;
     }else if(part<2.5){
        from=vec2(0.,.093);
        to=vec2(dx,.093+lift);
        turn=-.16*sin(u*6.283);
     }else{
        float arm=-(.232+.048*sin(gait.y*95.))*cos(swing*6.28318)-.084;
        from=vec2(.025,1.395);to=from+vec2(.0,bounce);
        turn=arm;
        if(part>3.5){
          from.y-=.30;to+=rotate2(arm)*vec2(0.,-.30);
          turn+=.245+.097*sin(6.28318*swing);
        }
     }
    }
    float glance=.245*sin(seconds*.81+gait.y*52.)+.062*sin(seconds*1.9+gait.y*5.);
    float shoulder=.083*cos(f*6.28318);
    float twist=joint.x>10.5 && joint.x<11.5?glance:shoulder*smoothstep(1.,1.4,position.y);
    objectNormal.xy=rotate2(turn)*objectNormal.xy;
    objectNormal.xz=rotate2(twist)*objectNormal.xz;
   `,
      )
      .replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    transformed.xy=rotate2(turn)*(position.xy-from)+to;
    transformed.xz=rotate2(twist)*transformed.xz;
    transformed.z+=.019*sin(6.28318*f);
    if(joint.x>11.5){
      float hem=1.-smoothstep(.586,1.,position.y);
      transformed.x+=hem*(.05*sin(f*12.56637)+.054*position.z*cos(f*6.28318));
      transformed.z+=.024*hem*cos(f*6.28318);
    }
   `,
      )
  }
  const canvasShadow = canvas(96),
    g = canvasShadow.createRadialGradient(48, 48, 0, 48, 48, 48)
  g.addColorStop(0, 'rgba(19,17,23,.91)')
  g.addColorStop(0.51, 'rgba(20,20,28,.69)')
  g.addColorStop(1, 'rgba(23,22,30,0)')
  canvasShadow.fillStyle = g
  canvasShadow.fillRect(0, 0, 96, 96)
  const sm = new T.MeshBasicMaterial({
    map: texture(canvasShadow),
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  })
  const shadows = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sm, guests * 2)
  shadows.frustumCulled = false
  scene.add(shadows)
  const groups = Array.from({ length: 6 }, (_, k) => {
    const count = Math.ceil(guests / 6)
    const meshes = [true, false].map((high) => {
      const geo = pedestrian(k, high)
      for (let key of ['complexion', 'fabric', 'trousers', 'gait'])
        geo.setAttribute(
          key,
          new T.InstancedBufferAttribute(
            new Float32Array(count * (key === 'gait' ? 2 : 3)),
            key === 'gait' ? 2 : 3,
          ),
        )
      const mesh = new T.InstancedMesh(geo, cloth, count)
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      scene.add(mesh)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      return mesh
    })
    return meshes
  })
  const dummy = new T.Object3D(),
    unit = new V(),
    first = new V()
  let drawn = 0
  return {
    first,
    get count() {
      return drawn
    },
    update: (time: number, eye: T.Camera, light: number, player?: { s: number; v: number }) => {
      drawn = 0
      const frustum = new T.Frustum().setFromProjectionMatrix(
        new T.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse),
      )
      const ball = new T.Sphere(unit, 1.18)
      shadows.count = 0
      for (const group of groups) for (const mesh of group) mesh.count = 0
      timer.value = time
      for (const guest of choices) {
        let { s, v, bearing } = path(guest.offset + 1.19 * time)
        // Keep the inner lane clear when the viewer steps into a stream of visitors.
        const sign = v < 0 ? -1 : 1
        const nearEnd = T.MathUtils.smoothstep(end - Math.abs(s), 0, 3)
        v += nearEnd * 0.081 * sin(0.49 * time + guest.phase)
        if (player) {
          const distance = Math.abs(player.s - s)
          if (distance > 3.9) guest.side = 0
          else {
            if (!guest.side) guest.side = player.v * sign < 0.48 ? sign : -sign
            const gap = guest.side * (v - player.v)
            const weight = 1 - T.MathUtils.smoothstep(distance, 0.58, 3.9)
            const move = T.MathUtils.clamp(player.v + guest.side * 0.79, -1.19, 1.19) - v
            if (gap < 0.79) {
              v += move * weight
              bearing += 0.33 * move * Math.sin(Math.PI * weight) * Math.sign(player.s - s)
            }
          }
        } else guest.side = 0
        const p = point(s / radius, -Math.max(0, Math.min(1, (Math.abs(s) - 75) * 3)) * 0.052, v)
        if (guest.id === 0) first.copy(p)
        unit.copy(p)
        unit.y += 0.9
        const distance = eye.position.distanceTo(unit)
        if (!frustum.intersectsSphere(ball) || distance < (player ? 0.5 : 0.94)) continue
        drawn++
        const group = groups[guest.group][+(distance > 13)]
        const i = group.count++,
          attr = group.geometry.attributes
        dummy.position.copy(p)
        dummy.rotation.set(0, -bearing, 0)
        dummy.scale.setScalar(guest.scale)
        dummy.updateMatrix()
        group.setMatrixAt(i, dummy.matrix)
        attr.gait.setXY(i, guest.step, guest.phase)
        attr.complexion.setXYZ(i, guest.skin.r, guest.skin.g, guest.skin.b)
        attr.fabric.setXYZ(i, guest.shirt.r, guest.shirt.g, guest.shirt.b)
        attr.trousers.setXYZ(i, guest.trousers.r, guest.trousers.g, guest.trousers.b)
        dummy.position.y += 0.014
        dummy.scale.set(0.84, 1, 0.55)
        dummy.updateMatrix()
        shadows.setMatrixAt(shadows.count++, dummy.matrix)
        const offset = Math.min(0.58, 1.22 - Math.abs(v))
        dummy.position.x -= offset * 0.84
        dummy.position.z += offset * 0.5
        dummy.rotation.y = 0.55
        dummy.scale.set(1.77, 1, 0.539)
        dummy.updateMatrix()
        shadows.setMatrixAt(shadows.count++, dummy.matrix)
      }
      sm.opacity = 0.73 - 0.24 * light
      shadows.instanceMatrix.needsUpdate = true
      for (const pair of groups)
        for (const m of pair) {
          m.visible = m.count > 0
          if (!m.visible) continue
          m.instanceMatrix.needsUpdate = true
          for (const k of ['complexion', 'fabric', 'trousers', 'gait'])
            m.geometry.attributes[k].needsUpdate = true
        }
    },
  }
}
