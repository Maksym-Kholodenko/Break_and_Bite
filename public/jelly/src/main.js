/* Jelly Playground V14 — a React-controlled SVG character, drawn entirely with paths.
   No PNG, sprite sheets, animation libraries, or external requests. */
(function () {
  'use strict';
  var h = React.createElement;
  var embedMode = new URLSearchParams(location.search).get('embed');
  var quietStage = new URLSearchParams(location.search).get('quiet') === '1';
  if(embedMode === 'compact' || embedMode === 'full') document.body.classList.add('embed-' + embedMode);
  var COLORS = {
    red: {name:'Red',main:'#f27488',deep:'#ce465d',glow:'#ffcfda'},
    orange: {name:'Orange',main:'#ffad63',deep:'#d47734',glow:'#ffdfc1'},
    yellow: {name:'Yellow',main:'#f2cf58',deep:'#c09a26',glow:'#fff3b3'},
    green: {name:'Green',main:'#77d3a0',deep:'#31996c',glow:'#cfffe2'},
    blue: {name:'Blue',main:'#7ab9f7',deep:'#4582ca',glow:'#d6f0ff'},
    indigo: {name:'Indigo',main:'#8a8be8',deep:'#5556bd',glow:'#ddddff'},
    violet: {name:'Violet',main:'#b181ee',deep:'#7e43bf',glow:'#ecd9ff'}
  };
  // Each meal check-in will eventually drive fullness in Break & Bite.
  // Here, the same scale is previewable without waiting for a real day.
  var FULLNESS_STOPS = [
    { percent:0, label:'Melted', color:'#F0E2FF' },
    { percent:25, label:'Hungry', color:'#DDC3F8' },
    { percent:50, label:'Peckish', color:'#C39AF0' },
    { percent:75, label:'Content', color:'#A86BE5' },
    { percent:100, label:'Full', color:'#8943D8' }
  ];
  function rgb(hex) {
    return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];
  }
  function toHex(parts) {
    return '#'+parts.map(function(v){return Math.round(clamp(v,0,255)).toString(16).padStart(2,'0');}).join('');
  }
  function blendHex(a,b,t) {
    var c=rgb(a),d=rgb(b);t=clamp(t,0,1);
    return toHex(c.map(function(v,i){return v+(d[i]-v)*t;}));
  }
  function colorAtFullness(colorName,fullness) {
    var f=clamp(fullness,0,100), base=COLORS[colorName], main;
    if(colorName==='violet') {
      var n=Math.min(3,Math.floor(f/25));
      main=blendHex(FULLNESS_STOPS[n].color,FULLNESS_STOPS[n+1].color,(f-n*25)/25);
    } else {
      main=blendHex('#F0E2FF',base.main,f/100);
    }
    return {main:main,light:blendHex(main,'#fffaff',.38),
      deep:blendHex(main,colorName==='violet'?'#8241CE':base.deep,.40+.28*f/100),
      glow:blendHex(main,'#fffaff',.65)};
  }
  function hungerStage(fullness) {
    if(fullness<=8)return 'faint';
    if(fullness<=36)return 'hungry';
    if(fullness<=62)return 'peckish';
    if(fullness<=87)return 'content';
    return 'fed';
  }
  var STAGE_LABELS = {fed:'Full and happy',content:'Content',peckish:'A little hungry',hungry:'Hungry and sleepy',faint:'Melted — needs food'};
  var SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
  var CONTROLS = [
    { id:'left', label:'Move left', symbol:'←', hotkey:'←' },
    { id:'right', label:'Move right', symbol:'→', hotkey:'→' },
    { id:'rollL', label:'Roll left', symbol:'↶', hotkey:'A' },
    { id:'rollR', label:'Roll right', symbol:'↷', hotkey:'D' },
    { id:'jump', label:'Jump', symbol:'↑', hotkey:'Space' },
    { id:'squish', label:'Squish', symbol:'↔', hotkey:'S' },
    { id:'stretch', label:'Stretch', symbol:'↕', hotkey:'W' },
    { id:'wiggle', label:'Wiggle', symbol:'〰', hotkey:'G' },
    { id:'blink', label:'Blink', symbol:'◡', hotkey:'B' },
    { id:'dance', label:'Celebrate', symbol:'✦', hotkey:'P' }
  ];
  var DURATIONS = { left: 1400, right: 1400, rollL: 1630, rollR: 1630, jump: 1390, squish: 920, stretch: 920, wiggle: 1780, blink: 480, dance: 1650, pet: 910, love: 1850, eat: 1400 };
  var LABELS = { grab:'Held gently', toss:'Bouncing and rolling to a stop', idle:'Just chilling', left:'Little hops to the left', right:'Little hops to the right', rollL:'Rolling smoothly to the left', rollR:'Rolling smoothly to the right', jump:'Boing!', squish:'Squiiish', stretch:'Stretching!', wiggle:'A wave through the jelly', blink:'Blink!', dance:'Celebration time!', pet:'That tickles!', love:'You made Jelly feel loved! ♡', eat:'Yummy! Thank you for feeding me!'  };
  function clamp(v, a, b) { return Math.min(b, Math.max(a,v)); }
  function smooth(t) { return t*t*(3-2*t); }
  var RADIUS = 104;
  // A true circle at rest. Wiggle is a travelling deformation of the SVG outline,
  // not a rotation or translation of an oval image.
  function blobPath(amp, phase) {
    var count = 64, points = [];
    for (var i=0; i<count; i++) {
      var angle = -Math.PI/2 + i * Math.PI*2 / count;
      var radial = RADIUS + amp * .72 * Math.sin(3*angle - phase);
      var x = radial*Math.cos(angle);
      var y = radial*Math.sin(angle);
      // The horizontal shear changes at different heights: the silhouette bends
      // in an S-shape, while its side lobes ripple like actual jelly.
      x += amp * .68 * Math.sin(3.1*y/RADIUS*Math.PI - phase);
      points.push({ x:x, y:y });
    }
    // Quadratic interpolation through midpoints leaves no corners or flat base.
    var p0=points[0], last=points[count-1];
    var d='M '+((last.x+p0.x)/2).toFixed(2)+' '+((last.y+p0.y)/2).toFixed(2);
    for(var j=0;j<count;j++) {
      var a=points[j], b=points[(j+1)%count];
      d+=' Q '+a.x.toFixed(2)+' '+a.y.toFixed(2)+' '+((a.x+b.x)/2).toFixed(2)+' '+((a.y+b.y)/2).toFixed(2);
    }
    return d+' Z';
  }
  // The resting blob is circular, but the exhausted jelly has a rounded top
  // and an organic wavy edge along the bottom, like a puddle of jelly.
  function meltedPath() {
    // Symmetric melted silhouette: smooth rounded side lobes on both sides
    // and a gently wavy bottom edge, without the angular left kink.
    return 'M -161 35 '+
      'C -161 22 -155 16 -141 6 '+
      'C -127 -5 -121 -22 -109 -48 '+
      'C -90 -89 -48 -102 9 -100 '+
      'C 48 -102 90 -89 109 -48 '+
      'C 121 -22 127 -5 141 6 '+
      'C 155 16 161 22 161 35 '+
      'C 161 47 152 53 140 52 '+
      'C 126 51 116 57 108 61 '+
      'C 96 67 82 65 72 59 '+
      'C 59 52 46 52 36 58 '+
      'C 23 66 11 67 0 60 '+
      'C -11 53 -24 54 -35 61 '+
      'C -48 69 -62 69 -74 61 '+
      'C -85 54 -98 53 -109 60 '+
      'C -121 67 -135 66 -146 57 '+
      'C -152 53 -161 47 -161 35 Z';
  }
  function meltedShadowPath() {
    // A shallow, irregular shadow whose lobes follow the melted contour.
    // Unlike an ellipse, its near and far edges have different soft waves.
    return 'M -172 0 '+
      'C -165 -9 -151 -10 -137 -6 '+
      'C -122 -2 -116 2 -101 -4 '+
      'C -88 -9 -72 -5 -59 -2 '+
      'C -46 1 -39 -9 -24 -8 '+
      'C -9 -6 -5 -1 9 -4 '+
      'C 24 -9 34 -8 47 -3 '+
      'C 63 2 72 -9 87 -7 '+
      'C 103 -5 113 2 127 -3 '+
      'C 148 -9 167 -4 175 0 '+
      'C 169 10 154 12 142 10 '+
      'C 125 7 117 18 99 16 '+
      'C 83 14 77 9 62 14 '+
      'C 47 19 31 16 17 14 '+
      'C 2 10 -9 20 -25 17 '+
      'C -43 13 -51 10 -65 17 '+
      'C -82 21 -94 15 -109 13 '+
      'C -130 11 -143 18 -157 13 '+
      'C -169 10 -179 5 -172 0 Z';
  }
  function icon(name) {
    var paths = {
      sparkle:'M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z',
      refresh:'M20 11a8 8 0 1 0-2.35 5.65M20 4v7h-7',
      info:'M12 17v-5m0-4h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20',
      bolt:'M13 2L4 14h7l-1 8 10-13h-7l0-7z'
    };
    return h('svg', { viewBox:'0 0 24 24', width:17,height:17, fill:'none', stroke:'currentColor', strokeWidth:1.8, strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':'true'}, h('path',{d:paths[name]}));
  }
  function JellyStage(props) {
    var p = props.pose;
    var accessories=props.accessories||{};
    var color = colorAtFullness(props.color,p.fullness===undefined?100:p.fullness);
    var spin = p.angle + p.tilt;
    var faceX = p.lookX || 0;
    var eyey = -24;
    var blinkY = p.blink;
    // Each googly eye has its own pupil, so close objects can make the
    // character slightly cross-eyed without breaking cursor tracking.
    var eyeLeftX = p.gazeLX === undefined ? 9 : p.gazeLX;
    var eyeLeftY = p.gazeLY === undefined ? -1 : p.gazeLY;
    var eyeRightX = p.gazeRX === undefined ? -9 : p.gazeRX;
    var eyeRightY = p.gazeRY === undefined ? -1 : p.gazeRY;
    var faceInk = '#392080';
    var faint = p.hunger === 'faint' && p.kind !== 'eat';
    var faceHidden = !!p.faceHidden;
    var hungry = p.hunger === 'hungry' && p.kind !== 'eat';
    var bounce = clamp(p.lift/176,0,1);
    var moving = p.kind === 'left' || p.kind === 'right';
    // Keep every deformation centered at the jelly's own (0, 0) origin.
    // CSS transform-box:fill-box would reinterpret this origin as the SVG
    // bounding box corner, producing the unwanted sideways drift.
    var bodyGroup = 'translate('+p.x.toFixed(2)+' '+(257-p.lift).toFixed(2)+') rotate('+spin.toFixed(2)+') scale('+p.sx.toFixed(3)+' '+p.sy.toFixed(3)+')';
    // Scale the original V9 melted pose about its floor contact, not its center.
    // The ghost is a separate SVG group and keeps its original size and motion.
    var meltedScale = faint && embedMode==='compact' ? .9 : 1;
    if(faint && embedMode==='compact')bodyGroup='translate('+p.x+' '+(365+(296-365)*meltedScale)+') scale('+meltedScale+')';
    // Stars are painted BEFORE the jelly body so they appear behind it.
    // Their centers stay outside the sphere; no particle covers its face.
    var stars = (!faceHidden && !faint && (p.kind === 'dance' || p.kind === 'pet' || p.kind === 'love' || p.kind === 'eat' || p.kind === 'jump')) ? [
      [-151,-58, .74],[-104,-136,.88],[111,-137,.8],[157,-27,.7],[8,-149,.56]
    ] : [];
    return h('div',{className:'stage-wrap'},
      h('div',{className:'stage-topline'},
        h('span',{className:'stage-chip'},h('span',{className:'live-dot'}), ' Live SVG character'),
        h('span',{className:'stage-note'},'Hold & drag to lift · Release to throw · Hover diagonally to pet')
      ),
      h('svg',{id:'jelly-stage-svg',className:'playground-svg',viewBox:embedMode==='compact' ? '180 0 580 388' : embedMode==='full' ? '155 -30 630 455' : (window.innerWidth <= 560 ? '190 0 560 430' : '0 0 940 430'),role:'img','aria-label':'Interactive jelly whose color reflects fullness; exhausted jelly has a wavy bottom and a ghost'},
        h('defs',null,
          h('linearGradient',{id:'bodyGradient',x1:'18%',y1:'5%',x2:'86%',y2:'95%'},
            h('stop',{offset:'0%',stopColor:color.light}),
            h('stop',{offset:'37%',stopColor:color.main}),
            h('stop',{offset:'100%',stopColor:color.deep})),
          h('linearGradient',{id:'glassShine',x1:'0%',y1:'0%',x2:'100%',y2:'100%'},
            h('stop',{offset:'0%',stopColor:'#fff',stopOpacity:.72}),
            h('stop',{offset:'100%',stopColor:'#fff',stopOpacity:0})),
          h('radialGradient',{id:'groundGlow'},
            h('stop',{offset:'0%',stopColor:color.glow,stopOpacity:.86}),
            h('stop',{offset:'100%',stopColor:color.glow,stopOpacity:0})),
          h('filter',{id:'blurShadow',x:'-50%',y:'-100%',width:'200%',height:'300%'},
            h('feGaussianBlur',{stdDeviation:10}))
        ),
        h('ellipse',{cx:470,cy:358,rx:390,ry:65,fill:'url(#groundGlow)',opacity:faint?.19:.55}),
        h('path',{d:'M 70 365 C 265 372 671 372 870 365',stroke:'#dcebe7',strokeWidth:2,fill:'none',strokeLinecap:'round'}),
        faint ? h('g',null,
          h('path',{d:meltedShadowPath(),transform:'translate('+p.x+' 363) scale('+(1.065*meltedScale)+' '+(1.18*meltedScale)+')',fill:color.deep,opacity:.22,filter:'url(#blurShadow)'}),
          h('path',{d:meltedShadowPath(),transform:'translate('+p.x+' 360) scale('+meltedScale+')',fill:color.deep,opacity:.14})
        ) : h('g',null,
          h('ellipse',{cx:p.x,cy:363,rx:105*(1-.18*bounce),ry:14*(1-.2*bounce),fill:'#567569',opacity:.2-.075*bounce,filter:'url(#blurShadow)'}),
          h('ellipse',{cx:p.x,cy:361,rx:84*(1-.13*bounce),ry:8,fill:'#688a7c',opacity:.13-.08*bounce})
        ),
        // BACKGROUND CELEBRATION LAYER (rendered below the character).
        stars.map(function(s,i){
          var shimmer=Math.sin(p.time*8+i*1.7);
          return h('g',{
            key:'star'+i,
            className:'jelly-back-star',
            transform:'translate('+(p.x+s[0])+ ' '+(257+s[1]-p.lift*.27)+') scale('+(s[2]*(.94+.12*shimmer))+')',
            opacity:.62+.25*Math.abs(shimmer)
          },h('path',{d:'M0 -13 Q3 -3 13 0 Q3 3 0 13 Q-3 3 -13 0 Q-3 -3 0 -13 Z',fill:'#ffc96a'}));
        }),
        h('g',{id:'jelly-body-group',transform:bodyGroup,className:'jelly-figure'+(p.hovered?' is-hovered':''),
          onClick:props.onPet,onMouseEnter:props.onHoverStart,onMouseMove:props.onBrush,onMouseLeave:props.onHoverEnd,
          onMouseDown:props.onGestureStart,
          style:{cursor:faint?'not-allowed':(p.isHeld?'grabbing':'grab')}},
          h('path',{d:faint?meltedPath():blobPath(p.wave||0,p.phase||0),fill:'url(#bodyGradient)',stroke:color.deep,strokeWidth:3.2,strokeLinejoin:'round'}),
          h('path',{d:faint?'M -128 -41 C -104 -75 -63 -87 -26 -86 C -61 -66 -92 -46 -123 -37 Z':'M -76 -41 C -79 -63 -48 -89 -12 -92 C -20 -76 -36 -53 -60 -38 C -69 -32 -74 -34 -76 -41 Z',fill:'url(#glassShine)',opacity:faint?.52:.72}),

          !faint && accessories.head==='cozy-beanie' ? h('g',{'data-accessory':'cozy-beanie',strokeLinejoin:'round'},
            h('path',{d:'M -66 -79 Q -67 -135 0 -137 Q 67 -135 66 -79 Z',fill:'#bf7dd9',stroke:'#78439e',strokeWidth:3}),
            h('path',{d:'M -39 -91 Q -40 -119 -20 -130 M 0 -92 V -135 M 39 -91 Q 40 -119 20 -130',fill:'none',stroke:'#e9b6ef',strokeWidth:3,strokeLinecap:'round'}),
            h('circle',{cx:0,cy:-139,r:13,fill:'#f7cced',stroke:'#a25ab4',strokeWidth:2.5}),
            h('rect',{x:-70,y:-94,width:140,height:24,rx:12,fill:'#e7b7ec',stroke:'#78439e',strokeWidth:3})) : null,
          !faceHidden ? h('g',{id:'jelly-face-root',transform:'translate('+faceX+' 0)'},
            // In the melted state the eyes are two straight, mirrored shut lines.
            faint ? h('g',{stroke:faceInk,strokeWidth:5,strokeLinecap:'round',fill:'none'},
              h('path',{d:'M -72 -23 L -18 -23'}),
              h('path',{d:'M 18 -23 L 72 -23'})) :
            h('g',null,
              h('g',{className:'jelly-eye jelly-eye-left',transform:'translate(-43 '+eyey+') scale(1 '+blinkY*(hungry?.7:1)+')'},
                h('ellipse',{cx:0,cy:0,rx:27,ry:28,fill:'#ffffff'}),
                h('g',{className:'pupil pupil-left',transform:'translate('+eyeLeftX.toFixed(2)+' '+eyeLeftY.toFixed(2)+')'},
                  h('circle',{cx:0,cy:0,r:11.6,fill:faceInk}))),
              h('g',{className:'jelly-eye jelly-eye-right',transform:'translate(43 '+eyey+') scale(1 '+blinkY*(hungry?.7:1)+')'},
                h('ellipse',{cx:0,cy:0,rx:27,ry:28,fill:'#ffffff'}),
                h('g',{className:'pupil pupil-right',transform:'translate('+eyeRightX.toFixed(2)+' '+eyeRightY.toFixed(2)+')'},
                  h('circle',{cx:0,cy:0,r:11.6,fill:faceInk})))),
            !faint && accessories.face==='round-glasses' ? h('g',{'data-accessory':'round-glasses',fill:'none',stroke:'#56365f',strokeWidth:4.4,strokeLinecap:'round',strokeLinejoin:'round'},
              h('circle',{cx:-28,cy:-6,r:13.5}),h('circle',{cx:28,cy:-6,r:13.5}),
              h('path',{d:'M -14 -6 H 14 M -41 -6 h -10 M 41 -6 h 10'}),
              h('path',{d:'M -14 2 q -5 6 -10 10 M 14 2 q 5 6 10 10',opacity:.55})) : null,
            !faint && accessories.eyes==='star-lashes' ? h('g',{'data-accessory':'star-lashes',fill:'none',stroke:faceInk,strokeWidth:4.5,strokeLinecap:'round',opacity:blinkY>.25?1:0},
              h('path',{d:'M -65 -40 l -8 -10 M -53 -49 l -3 -11 M -40 -51 l 2 -10 M 65 -40 l 8 -10 M 53 -49 l 3 -11 M 40 -51 l -2 -10'})) : null,
            (!faint && (p.kind==='love'||p.kind==='eat'||p.kind==='pet')) ? h('g',{fill:'#ff819e',opacity:.65},
              h('ellipse',{cx:-72,cy:18,rx:17,ry:8}),h('ellipse',{cx:72,cy:18,rx:17,ry:8})) : null,
            faint ? h('ellipse',{cx:0,cy:22,rx:8.6,ry:10.4,fill:faceInk}) :
            hungry ? h('g',null,h('path',{d:'M -15 35 Q 0 21 15 35',stroke:faceInk,strokeWidth:4,strokeLinecap:'round',fill:'none'}),accessories.mouth==='pearly-smile'?h('g',{'data-accessory':'pearly-smile'},h('rect',{x:-8,y:29,width:7,height:7,rx:1.5,fill:'#fff'}),h('rect',{x:1,y:29,width:7,height:7,rx:1.5,fill:'#fff'})):null) :
            p.mouthOpen
              ? h('ellipse',{cx:0,cy:23,rx:10,ry:8.5,fill:faceInk})
              : accessories.mouth==='pearly-smile' ? h('g',{'data-accessory':'pearly-smile'},
              h('path',{d:'M -22 17 Q 0 23 22 17 Q 17 39 0 39 Q -17 39 -22 17 Z',fill:faceInk,stroke:faceInk,strokeWidth:2,strokeLinejoin:'round'}),
              h('path',{d:'M -18 20 Q 0 25 18 20 L 15 27 Q 0 31 -15 27 Z',fill:'#fff'}),
              h('path',{d:'M -7 23 v5 M 7 23 v5',stroke:'#d6c5e8',strokeWidth:1.3})) :
            (p.kind==='dance'||p.kind==='love'||p.kind==='eat'||p.kind==='pet')
              ? h('path',{className:'jelly-celebrate-smile',d:'M -24 15 Q 0 27 24 15 Q 19 41 0 42 Q -19 41 -24 15 Z',fill:faceInk,stroke:faceInk,strokeWidth:2.1,strokeLinejoin:'round',strokeLinecap:'round'})
              : h('path',{d:'M -13 17 Q 0 30 13 17',fill:'none',stroke:faceInk,strokeWidth:3.9,strokeLinecap:'round',strokeLinejoin:'round'})
          ) : null
        ),
        // Affection: multiple clicks or diagonal strokes release floating hearts.
        !faceHidden && p.kind==='love' ? [ [-100,-83,1],[-53,-145,.7],[70,-125,.9],[120,-59,.65] ].map(function(a,i){
          var t=p.actionProgress||0;
          return h('g',{key:'heart'+i,transform:'translate('+(p.x+a[0])+' '+(257+a[1]-p.lift*.18-56*t-6*Math.sin(p.time*7+i))+') scale('+(a[2]*(.8+.28*Math.sin(Math.PI*t)))+')',opacity:Math.max(0,1-t)*.97},
            h('path',{d:'M0 9 C-5 5 -13 0 -13 -6 C-13 -16 -2 -17 0 -10 C4 -17 13 -16 13 -6 C13 0 5 5 0 9 Z',fill:i%2?'#ff8aaa':'#f35f89',stroke:'#f7b4c8',strokeWidth:1.5}));
        }) : null,
        // In the melted state, the spirit is a separate floating ghost:
        // round head, soft wavy tail, placed above-right of Jelly, gently bobbing.
        faint ? h('g',{className:'jelly-ghost',transform:'translate('+(p.x+138)+' '+(84 + Math.sin(p.time*2.15)*7).toFixed(2)+')',opacity:.91},
          h('path',{d:'M 0 -44 C -27 -44 -46 -25 -46 -2 C -46 22 -30 38 -8 41 C -2 42 2 46 1 52 C 0 58 -6 62 -12 67 C -5 67 2 64 8 60 C 13 57 16 53 17 47 C 18 41 22 36 27 33 C 40 24 46 12 46 -2 C 46 -25 27 -44 0 -44 Z',fill:'#F9EDFF',fillOpacity:.93,stroke:'#C294F0',strokeWidth:3.4,strokeLinejoin:'round'}),
          h('path',{d:'M -24 -29 Q -15 -38 -5 -36',fill:'none',stroke:'#fff',strokeWidth:5,strokeLinecap:'round',opacity:.58}),
          h('g',{stroke:'#8053B4',strokeWidth:4.4,strokeLinecap:'round'},
            h('path',{d:'M -18 -8 l 11 11 m 0 -11 l -11 11'}),
            h('path',{d:'M 7 -8 l 11 11 m 0 -11 l -11 11'}))) : null,
        moving ? h('g',{opacity:.32,fill:color.deep},
          h('ellipse',{cx:p.x-(p.kind==='right'?115:-115),cy:350,rx:16,ry:3}),
          h('ellipse',{cx:p.x-(p.kind==='right'?145:-145),cy:350,rx:7,ry:2})) : null
      ),
      h('div',{className:'stage-foot'},
        h('span',null,h('span',{className:'foot-dot'}),props.actionLabel),
        h('span',null,'SVG paths · React · CSS')
      )
    );
  }
  function ActionButton(props) {
    return h('button',{type:'button',className:'action-button'+(props.active?' active':''),onClick:function(){props.onPress(props.item.id);},title:'Keyboard: '+props.item.hotkey},
      h('span',{className:'action-symbol'},props.item.symbol),
      h('span',{className:'action-label'},props.item.label),
      h('span',{className:'hotkey'},props.item.hotkey));
  }
  function JellyApp(props) { React.Component.call(this, props);
    this.state = { accessories:{},color:'violet',speed:1,active:'idle',pose:{kind:'idle',x:470,lift:0,angle:0,sx:1,sy:1,tilt:0,blink:1,wave:0,phase:0,time:0,lookX:0,mouthOpen:false,gazeLX:9,gazeLY:-1,gazeRX:-9,gazeRY:-1,fullness:100,hunger:'fed'},count:0 };
    this.lastTime=0;this.compactMood=null;this.compactNext=0;this.compactAlternate=false;this.lastX=470;this.action=null;this.raf=null;
    this.cursor={x:0,y:0,active:false};this.gaze={lx:9,ly:-1,rx:-9,ry:-1};
    this.lastFedAt=performance.now();this.hungerPreview='auto';this.externalFullness=embedMode==='compact'?50:null;this.hovered=false;
    this.lastExternalFullness=100;this.lastCompactPetAt=0;this.pendingCompactSettle=null;
    this.compactSequenceStage=null;this.compactReturnToCenter=false;this.compactPendingBlink=false;
    this.clickStreak=0;this.lastClickAt=0;this.strokeStreak=0;this.lastStrokeAt=0;
    this.brushPrevious=null;this.brushDistance=0;this.brushCooldown=0;
    // A stroke can finish with a synthetic click. Keep it from replacing hearts with a pet/star animation.
    this.pointerGesture=null;this.suppressNextClick=false;
    this.drag=null;this.throwBody=null;this.holdFace=false;
    this.frame=this.frame.bind(this);this.keyDown=this.keyDown.bind(this);
    this.play=this.play.bind(this);this.reset=this.reset.bind(this);this.pet=this.pet.bind(this);
    this.feed=this.feed.bind(this);this.previewHunger=this.previewHunger.bind(this);
    this.hoverStart=this.hoverStart.bind(this);this.hoverEnd=this.hoverEnd.bind(this);this.brush=this.brush.bind(this);
    this.gestureStart=this.gestureStart.bind(this);this.gestureMove=this.gestureMove.bind(this);
    this.gestureEnd=this.gestureEnd.bind(this);this.gestureCancel=this.gestureCancel.bind(this);
    this.trackCursor=this.trackCursor.bind(this);this.clearCursor=this.clearCursor.bind(this);
    this.dragMove=this.dragMove.bind(this);this.dragRelease=this.dragRelease.bind(this);this.dragAbort=this.dragAbort.bind(this);
  }
  JellyApp.prototype=Object.create(React.Component.prototype);JellyApp.prototype.constructor=JellyApp;
  JellyApp.prototype.componentDidMount=function(){
    document.addEventListener('keydown',this.keyDown);
    window.addEventListener('pointermove',this.trackCursor,{passive:true});
    window.addEventListener('blur',this.dragAbort);
    document.addEventListener('pointerleave',this.clearCursor);
    window.addEventListener('mousemove',this.dragMove);
    window.addEventListener('mouseup',this.dragRelease);
    this.bridgeMessage=(e)=>{
      if(e.source!==window.parent || !e.data || typeof e.data!=='object')return;
      if(e.data.type==='breakbite-set-fullness'){
        const value=Number(e.data.value);
        if(Number.isFinite(value)){
          const previous=this.externalFullness, next=clamp(value,0,100);
          this.externalFullness=next;this.lastExternalFullness=next;
          if(!quietStage && embedMode==='compact' && previous!==null && next>previous+.01 && hungerStage(next)!=='faint')this.onCompactFullnessChange(next);
        }
        if(e.data.accessories && typeof e.data.accessories==='object'){var nextAccessories=e.data.accessories;if(JSON.stringify(this.state.accessories)!==JSON.stringify(nextAccessories))this.setState({accessories:nextAccessories});}
        if(COLORS[e.data.color]&&this.state.color!==e.data.color)this.setState({color:e.data.color});
      }
      if(!quietStage && e.data.type==='breakbite-action' && typeof e.data.value==='string')this.play(e.data.value);
      if(e.data.type==='breakbite-cursor' && Number.isFinite(e.data.x) && Number.isFinite(e.data.y)){this.cursor.x=e.data.x;this.cursor.y=e.data.y;this.cursor.active=true;}
      if(e.data.type==='breakbite-cursor-clear')this.cursor.active=false;
    };
    window.addEventListener('message',this.bridgeMessage);
    this.raf=requestAnimationFrame(this.frame);
  };
  JellyApp.prototype.componentWillUnmount=function(){
    document.removeEventListener('keydown',this.keyDown);
    window.removeEventListener('pointermove',this.trackCursor);
    window.removeEventListener('blur',this.dragAbort);
    document.removeEventListener('pointerleave',this.clearCursor);
    window.removeEventListener('mousemove',this.dragMove);
    window.removeEventListener('mouseup',this.dragRelease);
    window.removeEventListener('message',this.bridgeMessage);
    if(this.raf)cancelAnimationFrame(this.raf);
  };
  JellyApp.prototype.trackCursor=function(e){
    // Read the real pointer position without causing extra React renders.
    if(e.pointerType==='touch') return;
    this.cursor.x=e.clientX;this.cursor.y=e.clientY;this.cursor.active=true;
  };
  JellyApp.prototype.clearCursor=function(){this.cursor.active=false;};
  JellyApp.prototype.onCompactFullnessChange=function(nextFullness){
    if(embedMode!=='compact')return;
    var now=performance.now();
    var skipPet=this.lastCompactPetAt && (now-this.lastCompactPetAt)<=5000;
    this.pendingCompactSettle={skipPet:!!skipPet,requestedAt:now,fullness:nextFullness};
    if(!skipPet)this.lastCompactPetAt=now;
    if(!this.action&&!this.drag&&!this.throwBody)this.startPendingCompactSettle(now);
  };
  JellyApp.prototype.startPendingCompactSettle=function(now){
    if(embedMode!=='compact' || !this.pendingCompactSettle || this.drag || this.throwBody || this.action)return;
    var request=this.pendingCompactSettle;
    if(request.skipPet){
      this.pendingCompactSettle=null;
      this.compactSequenceStage=null;
      this.compactReturnToCenter=true;
      this.startCompactCentering(now);
      return;
    }
    this.compactSequenceStage='pet';
    this.action={kind:'pet',start:now,startX:this.lastX,automatic:true,compactCelebrate:true};
  };
  JellyApp.prototype.startCompactCentering=function(now){
    if(embedMode!=='compact' || this.drag || this.throwBody || this.action)return;
    var hunger=hungerStage(this.fullness(now));
    if(hunger==='faint' || Math.abs(this.lastX-470)<=18){
      this.lastX=470;
      this.compactReturnToCenter=false;
      this.compactSequenceStage=null;
      this.compactNext=now+450;
      return;
    }
    var kind=hunger==='peckish'?(this.lastX>470?'rollL':'rollR'):(this.lastX>470?'left':'right');
    this.compactSequenceStage='center';
    this.action={kind:kind,start:now,startX:this.lastX,automatic:true,centering:true};
  };
  JellyApp.prototype.keyDown=function(e) {
    if(quietStage)return;
    if(e.target && (e.target.tagName==='INPUT' || e.target.tagName==='SELECT'))return;
    var map={ArrowLeft:'left',ArrowRight:'right',a:'rollL',d:'rollR',w:'stretch',s:'squish',g:'wiggle',b:'blink',p:'dance',' ':'jump'};
    var id=map[e.key]||map[e.key.toLowerCase&&e.key.toLowerCase()];
    if(id){e.preventDefault();if(!e.repeat)this.play(id);}
  };
  JellyApp.prototype.play=function(kind) {
    if(this.state.pose.fullness<=8 && kind!=='eat')return; // No movement while melted.
    if(this.drag)return; // Don't interrupt a grabbed jelly.
    this.throwBody=null;
    var p=this.state.pose;
    this.lastX=p.x;
    this.action={kind:kind,start:performance.now(),startX:p.x};
    this.setState({active:kind,count:this.state.count+1});
  };
  // Mouse-down on Jelly temporarily removes the face; moving the held mouse
  // grabs its center. A short stationary down/up remains a normal affection click.
  // Global listeners keep the drag alive even when the cursor leaves the SVG.
  JellyApp.prototype.mouseToSvg=function(clientX,clientY){
    var svg=document.getElementById('jelly-stage-svg');
    if(!svg)return null;
    var m=svg.getScreenCTM();if(!m)return null;
    var pt=svg.createSVGPoint();pt.x=clientX;pt.y=clientY;
    var local=pt.matrixTransform(m.inverse());
    return {x:local.x,y:local.y};
  };
  JellyApp.prototype.bounds=function(){
    if(embedMode==='compact')return {left:345,right:595,top:this.state.accessories.head==='cozy-beanie'?155:110,floor:257};
    if(embedMode==='full')return {left:306,right:634,top:112,floor:257};
    return window.innerWidth<=560?{left:300,right:640,top:112,floor:257}:
       {left:116,right:824,top:112,floor:257};
  };
  JellyApp.prototype.gestureStart=function(e){
    if(e.button!==0 || this.state.pose.fullness<=8)return;
    // Let the heart animation finish completely before allowing new grabs.
    if(this.action && this.action.kind==='love')return;
    var point=this.mouseToSvg(e.clientX,e.clientY);
    if(!point)return;
    // Existing hover-only diagonal strokes are still handled by brush().
    var pose=this.state.pose;
    this.throwBody=null;this.action=null;
    this.suppressNextClick=false;
    this.holdFace=false;
    this.drag={start:point,last:point,startX:pose.x,startY:257-pose.lift,
      x:pose.x,y:257-pose.lift,active:false,trail:[{x:point.x,y:point.y,t:performance.now()}]};
    this.brushPrevious=null;this.brushDistance=0;
    this.setState({active:'grab'});
    if(e.preventDefault)e.preventDefault();
  };
  JellyApp.prototype.dragMove=function(e){
    if(!this.drag)return;
    if(!(e.buttons&1)){this.dragRelease(e);return;}
    var point=this.mouseToSvg(e.clientX,e.clientY);if(!point)return;
    var d=this.drag;
    var distance=Math.hypot(point.x-d.start.x,point.y-d.start.y);
    if(!d.active && distance<7)return;
    if(!d.active){d.active=true;this.setState({active:'grab'});}
    var b=this.bounds();
    d.x=clamp(d.startX+(point.x-d.start.x),b.left,b.right);
    d.y=clamp(d.startY+(point.y-d.start.y),b.top,b.floor);
    d.last=point;
    var now=performance.now();
    d.trail.push({x:point.x,y:point.y,t:now});
    while(d.trail.length>2 && d.trail[0].t<now-125)d.trail.shift();
  };
  JellyApp.prototype.dragRelease=function(e){
    if(!this.drag)return;
    var d=this.drag;
    var release=e&&typeof e.clientX==='number'?this.mouseToSvg(e.clientX,e.clientY):null;
    if(release && d.active){
      var b=this.bounds();
      d.x=clamp(d.startX+(release.x-d.start.x),b.left,b.right);
      d.y=clamp(d.startY+(release.y-d.start.y),b.top,b.floor);
      d.trail.push({x:release.x,y:release.y,t:performance.now()});
    }
    this.drag=null;
    this.holdFace=false;
    if(d.active){
      var trail=d.trail,tail=trail[trail.length-1],old=trail[0];
      // Use a window of recent movements rather than total drag distance:
      // releasing after holding still should DROP, not launch into space.
      for(var i=trail.length-2;i>=0;i--){
        if(tail.t-trail[i].t>=55){old=trail[i];break;}
      }
      var elapsed=Math.max(25,tail.t-old.t)/1000;
      var vx=clamp((tail.x-old.x)/elapsed,-950,950);
      var vy=clamp((tail.y-old.y)/elapsed,-1150,1150);
      if(tail.t-old.t<15){vx=0;vy=0;}
      this.lastX=d.x;
      this.throwBody={x:d.x,y:d.y,vx:vx,vy:vy,last:performance.now(),hitAt:-1000,hitWallAt:-1000};
      this.stageReturnAt=0;
      this.suppressNextClick=true;
      this.setState({active:'toss'});
    }else{
      this.setState({active:'idle'});
    }
  };
  JellyApp.prototype.dragAbort=function(){
    if(this.drag){
      // Browser loses focus: drop safely rather than leaving a floating object.
      this.dragRelease(null);
      if(this.throwBody){this.throwBody.vx=0;this.throwBody.vy=0;}
    }
    this.clearCursor();
  };
  JellyApp.prototype.gestureMove=function(){};
  JellyApp.prototype.gestureEnd=function(){};
  JellyApp.prototype.gestureCancel=function(){this.dragAbort();};
  JellyApp.prototype.pet=function(e){
    if(this.suppressNextClick){
      this.suppressNextClick=false;
      return; // Releasing a thrown character is not a pet/click.
    }
    if(this.drag)return;
    if(this.action && this.action.kind==='love')return;
    if(this.state.pose.fullness<=8)return;
    if(e && e.detail===0) {this.play('pet');return;}
    var now=performance.now();
    this.clickStreak=(now-this.lastClickAt<=2400)?this.clickStreak+1:1;
    this.lastClickAt=now;
    if(this.clickStreak>=3){this.clickStreak=0;this.play('love');}
    else this.play('pet');
  };
  JellyApp.prototype.hoverStart=function(){this.hovered=true;};
  JellyApp.prototype.hoverEnd=function(){this.hovered=false;this.brushPrevious=null;this.brushDistance=0;};
  JellyApp.prototype.brush=function(e){
    // Dragging takes precedence over petting. Hover-only strokes still work.
    if(this.drag || this.throwBody)return;
    if(this.action && this.action.kind==='love')return;
    if(this.state.pose.fullness<=8)return;
    if(e.pointerType==='touch')return;
    var node=e.currentTarget, matrix=node.getScreenCTM();
    if(!matrix)return;
    var svg=node.ownerSVGElement, point=svg.createSVGPoint();
    point.x=e.clientX;point.y=e.clientY;
    var local=point.matrixTransform(matrix.inverse());
    // Stroking is a deliberate diagonal sweep of the cursor over the body.
    if(Math.hypot(local.x,local.y)>102){this.brushPrevious=null;this.brushDistance=0;return;}
    var now=performance.now();
    if(this.brushPrevious){
      var dx=local.x-this.brushPrevious.x,dy=local.y-this.brushPrevious.y;
      var distance=Math.hypot(dx,dy);
      if(distance>3 && distance<55 && Math.abs(dx)/distance>.34 && Math.abs(dy)/distance>.28){
        this.brushDistance+=distance;
        if(this.brushDistance>=72 && now-this.brushCooldown>460){
          this.brushCooldown=now;this.brushDistance=0;
          // No click follows a hover-only stroke, so no suppression is needed.
          // Once hearts begin, finish that animation instead of replacing it
          // with stars from additional mouse movements in the same stroke.
          if(this.action && this.action.kind==='love'){
            this.brushPrevious={x:local.x,y:local.y};
            return;
          }
          this.strokeStreak=(now-this.lastStrokeAt<5200)?this.strokeStreak+1:1;
          this.lastStrokeAt=now;
          if(this.strokeStreak>=4){this.strokeStreak=0;this.play('love');}
          else if(this.strokeStreak%2===0)this.play('pet');
        }
      }
    }
    this.brushPrevious={x:local.x,y:local.y};
  };
  JellyApp.prototype.feed=function(){
    this.lastFedAt=performance.now();this.clickStreak=0;
    this.drag=null;this.throwBody=null;this.holdFace=false;
    if(this.hungerPreview!=='auto')this.hungerPreview=clamp(Number(this.hungerPreview)+25,0,100);
    // Actions are blocked while melted, so update the stage first.
    this.action={kind:'eat',start:performance.now(),startX:this.lastX};
    this.setState({active:'eat',count:this.state.count+1});
  };
  JellyApp.prototype.previewHunger=function(value){
    this.hungerPreview=value;
    if(value==='auto')this.lastFedAt=performance.now();
    this.action=null;this.drag=null;this.throwBody=null;this.holdFace=false;this.setState({active:'idle'});
  };
  JellyApp.prototype.fullness=function(now){
    if(this.externalFullness!==null)return this.externalFullness;
    if(this.hungerPreview!=='auto')return Number(this.hungerPreview);
    // Two-minute accelerated demo, never a real nutrition requirement.
    return clamp(100-(now-this.lastFedAt)/1200,0,100);
  };
  JellyApp.prototype.reset=function(){
    this.action=null;this.lastX=470;this.hovered=false;this.clickStreak=0;this.strokeStreak=0;
    this.pointerGesture=null;this.suppressNextClick=false;this.drag=null;this.throwBody=null;this.holdFace=false;
    this.lastFedAt=performance.now();this.hungerPreview='auto';
    this.lastExternalFullness=100;this.lastCompactPetAt=0;this.pendingCompactSettle=null;this.compactSequenceStage=null;this.compactReturnToCenter=false;this.compactPendingBlink=false;this.stageReturnAt=0;
    this.setState({active:'idle',pose:{kind:'idle',x:470,lift:0,angle:0,sx:1,sy:1,tilt:0,blink:1,wave:0,phase:0,time:0,lookX:0,mouthOpen:false,gazeLX:9,gazeLY:-1,gazeRX:-9,gazeRY:-1,hunger:'fed',fullness:100}});
  };
  JellyApp.prototype.frame=function(now) {
    var time=now/1000, speed=this.state.speed;
    var fullness=this.fullness(now), hunger=hungerStage(fullness);
    if(hunger==='faint') {
      if(embedMode==='compact'){
        // Exhaustion must never restart a queued feeding reaction.
        this.pendingCompactSettle=null;this.compactReturnToCenter=false;this.compactSequenceStage=null;this.compactPendingBlink=false;
        this.action=null;this.lastX=470;
      }else if(this.action && this.action.kind!=='eat')this.action=null;
      if(this.drag){this.drag=null;this.holdFace=false;}
      if(this.throwBody){this.lastX=this.throwBody.x;this.throwBody=null;}
    }
    var p={kind:'idle',x:this.lastX,lift:0,angle:0,sx:1,sy:1,tilt:0,
      blink:1,wave:0,phase:0,time:time,lookX:0,mouthOpen:false,gazeLX:9,gazeLY:-1,gazeRX:-9,gazeRY:-1,
      hunger:hunger,fullness:fullness,hovered:this.hovered,actionProgress:0,faceHidden:this.holdFace,isHeld:!!this.drag};
    if(embedMode==='compact' && !quietStage) {
      if(this.compactMood!==hunger){
        this.compactMood=hunger;this.compactNext=now+650;this.compactAlternate=false;this.compactDirection=null;
      }
      if(hunger!=='faint'&&!this.action&&!this.drag&&!this.throwBody&&this.pendingCompactSettle)this.startPendingCompactSettle(now);
      if(hunger!=='faint'&&!this.action&&!this.drag&&!this.throwBody&&this.compactReturnToCenter)this.startCompactCentering(now);
      if(!this.action&&!this.drag&&!this.throwBody&&!this.pendingCompactSettle&&!this.compactReturnToCenter&&hunger!=='faint'&&hunger!=='hungry'&&now>=this.compactNext){
        if(this.compactPendingBlink){
          this.compactPendingBlink=false;
          this.action={kind:'blink',start:now,startX:this.lastX,automatic:true,blinkOnly:true};
        }else{
          var kind;
          if(hunger==='fed'){
            this.lastX=470;p.x=470;
            kind=this.compactAlternate?'stretch':'squish';this.compactAlternate=!this.compactAlternate;
          }else if(hunger==='peckish')kind=this.lastX>=470?'rollL':'rollR';
          else {if(this.lastX>=589)this.compactDirection='left';else if(this.lastX<=351)this.compactDirection='right';else if(!this.compactDirection)this.compactDirection='right';kind=this.compactDirection;}
          this.action={kind:kind,start:now,startX:this.lastX,automatic:true};
        }
      }
    }
    if(embedMode==='compact' && quietStage) {
      if(hunger==='faint'){
        this.stageReturnAt=0;
      }else if(this.drag || this.throwBody || this.action){
        this.stageReturnAt=0;
      }else{
        if(!this.stageReturnAt)this.stageReturnAt=now+950;
        if(Math.abs(this.lastX-470)<=18){
          this.lastX=470;p.x=470;
        }else if(now>=this.stageReturnAt){
          var towardCenter=470-this.lastX;
          var returnKind=Math.abs(towardCenter)>125?(towardCenter>0?'rollR':'rollL'):(towardCenter>0?'right':'left');
          this.action={kind:returnKind,start:now,startX:this.lastX,automatic:true,quietReturn:true};
          this.stageReturnAt=0;
        }
      }
    }
    if(this.action && !this.drag && !this.throwBody) {
      var a=this.action, duration=DURATIONS[a.kind]/speed;
      if(a.automatic && hunger==='hungry')duration*=1;
      var t=clamp((now-a.start)/duration,0,1), bell=Math.sin(Math.PI*t);
      p.kind=a.kind;p.actionProgress=t;
      if(a.kind==='left' || a.kind==='right') {
        // Four small hops. The blob touches the ground between each bounce.
        var d=a.kind==='right'?1:-1;
        var minX=window.innerWidth<=560?306:136, maxX=window.innerWidth<=560?634:804;
        if(embedMode==='compact'){minX=350;maxX=590;}else if(embedMode==='full'){minX=306;maxX=634;}
        var to=clamp(a.startX+d*(embedMode==='compact'?120:150),minX,maxX);
        var hop=Math.pow(Math.abs(Math.sin(Math.PI*4*t)),1.25);
        var landing=Math.pow(1-hop,8)*Math.sin(Math.PI*t);
        p.x=a.startX+(to-a.startX)*smooth(t);
        p.lift=32*hop;
        p.sx=1-.045*hop+.12*landing;
        p.sy=1+.075*hop-.11*landing;
        if(hop<.08) p.lift=RADIUS*(p.sy-1);
        p.lookX=d*5*Math.sin(Math.PI*t);
        p.mouthOpen=!(embedMode==='compact'&&a.automatic);
      } else if(a.kind==='rollL' || a.kind==='rollR') {
        // Cartoon roll with anticipation, ground-aware deformations, one turn,
        // and a cushioned landing. The body is always scaled from its center.
        var dir=a.kind==='rollR'?1:-1;
        var minX=window.innerWidth<=560?306:136, maxX=window.innerWidth<=560?634:804;
        if(embedMode==='compact'){minX=350;maxX=590;}else if(embedMode==='full'){minX=306;maxX=634;}
        var to=clamp(a.startX+dir*(embedMode==='compact'?240:300),minX,maxX);
        if(embedMode==='compact'&&hunger==='peckish')p.mouthOpen=true;
        var u, q, theta, support;
        if(t<.16) {
          // Lower the center as the round jelly gathers momentum.
          u=smooth(t/.16);
          p.x=a.startX + dir*8*u;
          p.tilt=-dir*12*u;
          p.sx=1+.20*u;
          p.sy=1-.19*u;
          theta=p.tilt*Math.PI/180;
          support=RADIUS*Math.hypot(p.sx*Math.sin(theta),p.sy*Math.cos(theta));
          p.lift=support-RADIUS;
        } else if(t<.80) {
          // Its rotation and horizontal movement share the same eased progress.
          u=(t-.16)/.64;
          q=smooth(u);
          p.x=a.startX+dir*8+(to-a.startX-dir*8)*q;
          p.angle=dir*360*q;
          p.tilt=-dir*12*(1-smooth(clamp(u/.14,0,1)));
          var entry=1-smooth(clamp(u/.17,0,1));
          var exit=smooth(clamp((u-.83)/.17,0,1));
          var wobble=.055*Math.pow(Math.sin(Math.PI*u),2)*Math.sin(4*Math.PI*u);
          var flatten=.20*entry+.14*exit+wobble;
          p.sx=1+flatten;
          p.sy=1-.93*flatten;
          theta=(p.angle+p.tilt)*Math.PI/180;
          support=RADIUS*Math.hypot(p.sx*Math.sin(theta),p.sy*Math.cos(theta));
          p.lift=support-RADIUS+11*Math.sin(Math.PI*u);
          // A slight contour ripple while the jelly turns keeps it organic.
          p.wave=3.2*Math.sin(Math.PI*u);
          p.phase=4*Math.PI*u;
        } else if(t<.93) {
          // Impact: the jelly splashes outward symmetrically, then recoils.
          u=(t-.80)/.13;
          var impact=Math.sin(Math.PI*u);
          p.x=to;
          p.angle=dir*360;
          p.sx=1+.14+.17*impact;
          p.sy=1-.93*(.14+.17*impact);
          p.lift=RADIUS*(p.sy-1);
        } else {
          // Settle back into an exact circle with no sideways snapping.
          u=smooth((t-.93)/.07);
          p.x=to;
          p.angle=dir*360;
          p.sx=1+.14*(1-u);
          p.sy=1-.93*.14*(1-u);
          p.lift=RADIUS*(p.sy-1);
        }
      } else if(a.kind==='jump') {
        // Compress on the floor, release upward, then squash on landing.
        var u;
        if(t<.19) {
          u=smooth(t/.19);
          p.sx=1+.26*u;p.sy=1-.3*u;
          p.lift=RADIUS*(p.sy-1);
        } else if(t<.35) {
          u=smooth((t-.19)/.16);
          p.sx=1.26-.36*u;p.sy=.70+.46*u;
          p.lift=-RADIUS*.3+118*u;
        } else if(t<.57) {
          u=smooth((t-.35)/.22);
          p.sx=.90+.1*u;p.sy=1.16-.16*u;
          p.lift=118+(174-118)*u;
        } else if(t<.83) {
          u=smooth((t-.57)/.26);
          p.sx=1-.07*u;p.sy=1+.1*u;
          p.lift=174*(1-u);
        } else if(t<.93) {
          u=Math.sin(Math.PI*(t-.83)/.10);
          p.sx=.93+.37*u;p.sy=1.1-.38*u;
          p.lift=RADIUS*(p.sy-1);
        } else {
          u=smooth((t-.93)/.07);
          p.sx=1+.05*(1-u);p.sy=1-.04*(1-u);
          p.lift=RADIUS*(p.sy-1);
        }
        p.mouthOpen=t>.19&&t<.83;
      } else if(a.kind==='squish') {
        var amount=.5-.5*Math.cos(2*Math.PI*t);
        p.sx=1+.42*amount;p.sy=1-.43*amount;
        p.lift=RADIUS*(p.sy-1);
      } else if(a.kind==='stretch') {
        var amount=.5-.5*Math.cos(2*Math.PI*t);
        p.sx=1-.24*amount;p.sy=1+.37*amount;
        p.lift=RADIUS*(p.sy-1);
      } else if(a.kind==='wiggle') {
        // The actual outline ripples and bends; there is NO whole-body rotation.
        p.wave=17*Math.pow(Math.sin(Math.PI*t),.62);
        p.phase=2*Math.PI*3.25*t;
        p.lookX=5*Math.sin(p.phase)*Math.sin(Math.PI*t);
      } else if(a.kind==='blink') {
        // The body, mouth, position, scale and outline stay perfectly still.
        p.blink=1-.96*Math.pow(Math.sin(Math.PI*t),16);
      } else if(a.kind==='dance') {
        var env=Math.sin(Math.PI*t);
        var hop=Math.abs(Math.sin(Math.PI*t*5));
        p.lift=32*hop*env;
        p.sx=1-.08*hop*env;p.sy=1+.1*hop*env;
        p.wave=7*env;p.phase=t*9*Math.PI;
        p.mouthOpen=true;
      } else if(a.kind==='love') {
        var delight=Math.sin(Math.PI*t);
        var hop=Math.abs(Math.sin(Math.PI*t*4));
        p.lift=27*delight*hop;
        p.sx=1+.08*delight-.065*hop*delight;
        p.sy=1-.07*delight+.09*hop*delight;
        p.wave=6*delight;p.phase=5*Math.PI*t;
        p.mouthOpen=true;
      } else if(a.kind==='eat') {
        var nom=Math.abs(Math.sin(5*Math.PI*t))*Math.sin(Math.PI*t);
        p.sx=1+.13*nom;p.sy=1-.13*nom;
        p.lift=RADIUS*(p.sy-1);p.mouthOpen=true;
      } else if(a.kind==='pet') {
        var amount=Math.sin(Math.PI*t);
        p.sx=1+.2*amount;p.sy=1-.21*amount;
        p.lift=RADIUS*(p.sy-1);
        p.mouthOpen=true;
      }
      if(t>=1){
        var finished=a;
        p.x=(a.kind==='left'||a.kind==='right'||a.kind==='rollL'||a.kind==='rollR')?p.x:this.lastX;
        this.lastX=p.x;this.action=null;
        if(embedMode==='compact'){
          if(!quietStage){
            if(finished.compactCelebrate){
              this.pendingCompactSettle=null;
              this.compactSequenceStage=null;
              this.compactReturnToCenter=true;
              this.startCompactCentering(now);
            }else if(finished.centering){
              this.compactSequenceStage=null;
              if(hunger==='faint' || Math.abs(this.lastX-470)<=22){
                this.lastX=470;
                this.compactReturnToCenter=false;
                this.compactNext=now+450;
              }else{
                this.compactReturnToCenter=true;
                this.startCompactCentering(now);
              }
            }else if(finished.blinkOnly){
              this.compactNext=now+320;
            }else{
              this.compactPendingBlink=true;
              this.compactNext=now+1000;
            }
          }else{
            if(finished.quietReturn){
              this.stageReturnAt=Math.abs(this.lastX-470)<=22?(this.lastX=470, now+1500):now+260;
            }else{
              this.stageReturnAt=now+1200;
            }
          }
        }
        this.setState({active:'idle'});
      }
    }
    if(this.drag && hunger!=='faint'){
      // A held jelly follows the pointer, including vertical lifting.
      p.kind='grab';p.x=this.drag.x;p.lift=257-this.drag.y;
      p.sx=1.055;p.sy=.95;p.faceHidden=false;p.isHeld=true;
    }else if(this.throwBody && hunger!=='faint'){
      // Simple semi-implicit Euler physics in SVG coordinates; independent
      // of the user's screen resolution or the current rendering frame rate.
      var ball=this.throwBody,b=this.bounds();
      var dt=clamp((now-ball.last)/1000,0,.036);ball.last=now;
      var steps=Math.max(1,Math.ceil(dt/.012)),step=dt/steps;
      for(var k=0;k<steps;k++){
        ball.vy+=1150*step;
        ball.x+=ball.vx*step;
        ball.y+=ball.vy*step;
        if(ball.x<=b.left){ball.x=b.left;ball.vx=Math.abs(ball.vx)*.67;ball.hitWallAt=now;}
        if(ball.x>=b.right){ball.x=b.right;ball.vx=-Math.abs(ball.vx)*.67;ball.hitWallAt=now;}
        if(ball.y<=b.top){ball.y=b.top;ball.vy=Math.abs(ball.vy)*.56;ball.hitWallAt=now;}
        if(ball.y>=b.floor){
          ball.y=b.floor;
          if(ball.vy>48){ball.vy=-ball.vy*.65;ball.vx*=.86;ball.hitAt=now;}
          else{ball.vy=0;ball.vx*=Math.exp(-3.7*step);}
        }
      }
      p.kind='toss';p.x=ball.x;
      var impact=Math.max(0,1-(now-ball.hitAt)/210);
      var airborne=ball.y<b.floor-.15;
      p.sx=1+.14*impact;p.sy=1-.12*impact;
      p.lift=257-ball.y+(airborne?0:104*(p.sy-1));
      p.tilt=clamp(ball.vx*.012,-15,15)*(airborne?1:.18);
      p.mouthOpen=airborne;
      if(ball.y>=b.floor && ball.vy===0 && Math.abs(ball.vx)<10){
        this.lastX=ball.x;this.throwBody=null;this.stageReturnAt=quietStage && embedMode==='compact'?now+700:0;this.setState({active:'idle'});
      }
    }
    // Mood can change slowly, but exhaustion is absolutely static.
    // The unique melted silhouette is drawn from meltedPath(), not by
    // scaling the original circle into a flat oval.
    if(!this.action && !this.drag && !this.throwBody){
      if(p.hunger==='faint'){
        p.sx=1;p.sy=1;p.lift=-39;p.wave=0;p.blink=1;p.lookX=0;
      }else{
        var droop=clamp((100-fullness)/100,0,1);
        p.sx=1+droop*.16;
        p.sy=1-droop*.20;
        p.lift=RADIUS*(p.sy-1);
        if(p.hunger==='fed' && embedMode!=='compact'){
          var breathing=.010*Math.sin(time*2.3);
          p.sx-=breathing;p.sy+=breathing;p.lift=RADIUS*(p.sy-1);
        }
      }
    }
    // Compact idle uses the same original action engine; no second animation loop.
    if(embedMode==='compact' && hunger==='peckish')p.mouthOpen=true;
    // Convert mouse position into the face's LOCAL SVG coordinate system.
    // This also works while the jelly jumps, stretches, or rolls.
    if(embedMode==='compact'){p.x=clamp(p.x,345,595);if(hunger==='faint')p.x=470;}
    if(!this.action && !this.drag && !this.throwBody && embedMode==='compact' && hunger!=='faint'){
      var blinkPhase=((now%3800)+3800)%3800;
      if(blinkPhase<120){
        var blinkT=blinkPhase/120;
        p.blink=1-.96*Math.pow(Math.sin(Math.PI*blinkT),18);
      }
    }
    var targets={lx:9,ly:-1,rx:-9,ry:-1};
    var face=document.getElementById('jelly-face-root');
    var svg=document.getElementById('jelly-stage-svg');
    if(p.hunger!=='faint' && !p.faceHidden && this.cursor.active && face && svg) {
      // The cursor is in this iframe's CSS viewport pixels. getScreenCTM
      // includes viewBox, aspect-ratio letterboxing, CSS size and face rotation.
      var faceMatrix=face.getScreenCTM();
      if(faceMatrix) {
        var svgPoint=svg.createSVGPoint();
        svgPoint.x=this.cursor.x;
        svgPoint.y=this.cursor.y;
        var local=svgPoint.matrixTransform(faceMatrix.inverse());
        // Follow the pointer with two independent pupils; this retains a
        // funny cross-eyed look for close mouse positions.
        function pupilDirection(cx,cy) {
          var dx=local.x-cx,dy=local.y-cy;
          var distance=Math.hypot(dx,dy);
          var strength=clamp(distance/87,0,1);
          return distance>.001?{x:12.6*dx/distance*strength,y:13.5*dy/distance*strength}:{x:0,y:0};
        }
        var l=pupilDirection(-43,-24);
        var r=pupilDirection(43,-24);
        targets={lx:l.x,ly:l.y,rx:r.x,ry:r.y};
      }
    }
    var delta=clamp(this.lastTime?(now-this.lastTime)/1000:1/60,0,0.1);
    this.lastTime=now;
    var ease=1-Math.exp(-12*delta);
    ['lx','ly','rx','ry'].forEach(function(key){this.gaze[key]+=(targets[key]-this.gaze[key])*ease;},this);
    p.gazeLX=this.gaze.lx;p.gazeLY=this.gaze.ly;
    p.gazeRX=this.gaze.rx;p.gazeRY=this.gaze.ry;
    this.setState({pose:p});
    this.raf=requestAnimationFrame(this.frame);
  };
  JellyApp.prototype.render=function(){
    var self=this;
    return h('main',{className:'app-shell'},
      h('header',{className:'header'},
        h('div',{className:'brand'},h('span',{className:'logo'},'●'),h('div',null,h('strong',null,'Jelly Playground'),h('span',null,'Grab, throw & bounce'))),
        h('span',{className:'header-tag'},icon('sparkle'),' Interactive demo')),
      h('section',{className:'intro'},
        h('div',null,h('div',{className:'eyebrow'},'ONE JELLY. REAL MOVEMENT.'),h('h1',null,'Meet your little ',h('em',null,'jelly.')),
          h('p',null,'Hold the mouse button on Jelly to lift it, then release to toss it upward or toward a side wall. It bounces until it rests. Move diagonally without pressing to pet, or click three times for hearts. The jelly becomes paler as it gets hungry.')),
        h('div',{className:'mini-stat'},h('span',null,'Current mood'),h('strong',null,this.state.active!=='idle'?(LABELS[this.state.active]||'Just chilling'):(STAGE_LABELS[this.state.pose.hunger]||'Full and happy')),h('small',null,'Hold & drag to toss · Hover diagonally to pet'))),
      h(JellyStage,{pose:this.state.pose,color:this.state.color,accessories:this.state.accessories,
        actionLabel:this.state.active!=='idle'?(LABELS[this.state.active]||'Just chilling'):(STAGE_LABELS[this.state.pose.hunger]||'Full and happy'),
        onPet:this.pet,onHoverStart:this.hoverStart,onHoverEnd:this.hoverEnd,onBrush:this.brush,
        onGestureStart:this.gestureStart,onGestureEnd:this.gestureEnd}),
      h('section',{className:'care-panel','aria-label':'Jelly care and affection'},
        h('div',{className:'care-intro'},
          h('div',null,h('strong',null,'Care for Jelly'),h('p',null,'Five fullness levels change the jelly color and mood. Feed it to make the color deeper.')),
          h('button',{type:'button',className:'feed-button',onClick:this.feed},'🍽  Feed Jelly')),
        h('div',{className:'fullness-status','aria-live':'off'},
          h('div',{className:'fullness-head'},h('strong',null,'Fullness'),
            h('span',{className:'fullness-number'},Math.round(this.state.pose.fullness||0)+'% · '+(STAGE_LABELS[this.state.pose.hunger]||'Full and happy'))),
          h('div',{className:'fullness-track',role:'progressbar','aria-label':'Jelly fullness','aria-valuemin':0,'aria-valuemax':100,'aria-valuenow':Math.round(this.state.pose.fullness||0)},
            h('div',{className:'fullness-fill',style:{width:clamp(this.state.pose.fullness||0,0,100)+'%',background:colorAtFullness(this.state.color,this.state.pose.fullness||0).main}}))),
        h('div',{className:'care-options'},
          h('span',{className:'setting-label'},'Preview fullness'),
          [['auto','Automatic'],[100,'100% · Full'],[75,'75% · Content'],[50,'50% · Peckish'],[25,'25% · Hungry'],[0,'0% · Melted']].map(function(opt){
            return h('button',{key:String(opt[0]),type:'button',className:'mood-button'+(self.hungerPreview===opt[0]?' selected':''),
              'aria-pressed':self.hungerPreview===opt[0],onClick:function(){self.previewHunger(opt[0]);}},opt[1]);
          })),
        h('div',{className:'color-scale','aria-label':'Five levels from light to dark'},
          FULLNESS_STOPS.map(function(stop){return h('div',{className:'scale-entry',key:stop.percent},
            h('span',{className:'scale-dot',style:{background:stop.color}}),
            h('span',null,stop.percent+'% · '+stop.label));})),
        h('div',{className:'care-hint'},'Automatic preview fades over two minutes. Feed Jelly restores 25% in manual preview mode; in automatic mode it restarts at full. The real app will use actual meal check-ins, not this timer.')),
      h('section',{className:'toolbar'},
        h('div',{className:'toolbar-heading'},
          h('div',null,h('h2',null,'Try an animation'),h('p',null,'Hold and drag Jelly off the ground, then release to throw it up or sideways. It rebounds off the floor and side walls with decreasing energy. Pet by stroking diagonally without holding the button. Melted Jelly remains still until fed.')),
          h('button',{type:'button',className:'reset-button',onClick:this.reset},icon('refresh'),' Reset position')),
        h('div',{className:'actions'}, CONTROLS.map(function(c){return h(ActionButton,{key:c.id,item:c,active:self.state.active===c.id,onPress:self.play});})),
        h('div',{className:'customize'},
          h('div',{className:'color-controls'},h('span',{className:'setting-label'},'Jelly color'),
            Object.keys(COLORS).map(function(key){return h('button',{key:key,type:'button','aria-label':COLORS[key].name+' jelly',title:COLORS[key].name,className:'swatch'+(self.state.color===key?' selected':''),style:{'--swatch':COLORS[key].main},onClick:function(){self.setState({color:key});}},h('span',null,self.state.color===key?'✓':''));})),
          h('div',{className:'speed-control'},h('label',{htmlFor:'speed',className:'setting-label'},'Animation speed'),
            h('select',{id:'speed',value:this.state.speed,onChange:function(e){self.setState({speed:Number(e.target.value)});}},SPEEDS.map(function(s){return h('option',{key:s,value:s},s+'×');}))),
          h('div',{className:'tip'},icon('info'),h('span',null,'Keyboard: ← →  ·  Space to jump  ·  A / D to roll  ·  S to squish  ·  W to stretch'))
        )
      ),
      h('footer',null,'React + SVG + mouse-driven physics. Fully offline, no npm required. Break & Bite will use meal check-ins instead of this accelerated timer.')
    );
  };
  ReactDOM.render(h(JellyApp),document.getElementById('root'));
})();
