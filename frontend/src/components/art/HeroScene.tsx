import { Aircraft } from '@/components/art/Aircraft';

// on phones there is no free place next to the text, so the home page puts the plane below it
const PLANE_IN_HERO = 'max-sm:hidden right-[-4%] top-[13%] w-[56%] max-w-[640px] lg:right-[3%]';

interface HeroSceneProps {
  plane?: string;
  /** Which side stays visible when the picture is wider than its place. */
  keep?: 'middle' | 'right';
}

/**
 * Golden hour over the plains, seen from the edge of an airfield.
 * Text goes on the left. The picture grows with the window, so the buildings have to stay in the
 * right half (x above 690), else they end up behind the text on wide screens. The temple is left of
 * the wing for the same reason, so the plane never touches it.
 */
export function HeroScene({ plane = PLANE_IN_HERO, keep = 'middle' }: HeroSceneProps) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-marigold-400" aria-hidden="true">
      <svg viewBox="0 0 1440 760" preserveAspectRatio={keep === 'right' ? 'xMaxYMax slice' : 'xMidYMax slice'} className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffb113" />
            <stop offset="1" stopColor="#ffdc86" />
          </linearGradient>
        </defs>
        <rect width="1440" height="760" fill="url(#sky)" />
        <circle cx="918" cy="470" r="150" fill="#fff1c9" />

        {/* clouds: light top, shaded base. The left one would be behind the headline on small screens */}
        <g transform="translate(470 -178)" className="max-lg:hidden">
        <path d="M60 292C60 268 88 262 104 270C114 240 168 236 184 264C206 252 238 264 238 288C262 288 268 308 252 312H72C54 312 50 296 60 292Z" fill="#fff3d3" />
        <path d="M66 306C120 298 200 300 258 306C256 310 254 312 250 312H72C68 312 66 310 66 306Z" fill="#ffd88a" />
        </g>
        <path d="M1196 214C1196 196 1216 192 1228 198C1238 172 1284 170 1298 194C1316 186 1342 196 1342 214C1358 214 1362 230 1350 232H1206C1192 232 1188 218 1196 214Z" fill="#fff3d3" />

        {/* far hills */}
        <path d="M0 560C120 500 210 520 330 482C450 444 540 520 680 498C820 476 900 430 1040 470C1180 510 1300 458 1440 492V760H0Z" fill="#f7a548" />
        <path d="M680 498C820 476 900 430 1040 470C1110 490 1174 492 1232 487C1120 520 960 500 860 540C800 562 730 560 680 498Z" fill="#fbb968" />
        {/* middle hills */}
        <path d="M0 612C160 556 280 604 420 580C560 556 660 590 800 580C960 568 1080 540 1220 570C1310 590 1380 584 1440 570V760H0Z" fill="#e5683a" />

        {/* town on the ridge: temple tower in front of the sun, fort wall with a dome, arch, palms */}
        <g fill="#0b4f4d">
          <path d="M0 606C200 562 360 594 560 586C760 578 920 590 1100 576C1260 564 1360 582 1440 574V760H0Z" />
          <g transform="translate(918 590) scale(.85) translate(-240 -636)">
          <path d="M196 636L206 560H210L214 534H218L222 512H258L262 534H266L270 560H274L284 636Z" />
          <path d="M224 512C224 500 232 494 240 494C248 494 256 500 256 512Z" />
          <path d="M238 480H242V496H238Z" />
          </g>
          <g transform="translate(370 -46)">
          <path d="M330 640V588H352V578H360V588H372V578H380V588H392V578H400V588H430V640Z" />
          <path d="M394 588C394 562 412 552 416 538C420 552 438 562 438 588Z" />
          </g>
          <g transform="translate(-20 -46)">
          <path d="M1180 632V566H1170V554H1290V566H1280V632H1252V598C1252 584 1242 576 1230 576C1218 576 1208 584 1208 598V632Z" />
          <path d="M1196 554V542H1264V554Z" />
          </g>
        </g>
        <g stroke="#0b4f4d" strokeWidth="6" fill="none" strokeLinecap="round" transform="translate(520 -46)">
          <path d="M520 636C524 604 520 584 528 562" />
          <path d="M528 562C512 552 498 556 490 568M528 562C520 544 506 540 496 544M528 562C538 546 552 542 562 548M528 562C544 556 556 562 562 574" />
          <g transform="translate(-560 0)"><path d="M1348 628C1344 600 1350 586 1344 568" />
          <path d="M1344 568C1330 558 1318 562 1312 572M1344 568C1338 552 1326 550 1318 554M1344 568C1354 552 1366 552 1374 558M1344 568C1358 564 1368 570 1372 580" /></g>
        </g>

        {/* airfield */}
        <path d="M0 690C300 664 700 676 1440 656V760H0Z" fill="#082f2f" />
        <g fill="#ffc845">
          {Array.from({ length: 22 }, (_, i) => <circle key={i} cx={30 + i * 66} cy={704 - i * 0.9} r="3" />)}
        </g>
      </svg>

      <div className={`absolute ${plane}`}>
        <div className="-rotate-[9deg]"><Aircraft className="w-full animate-take-off" /></div>
      </div>
    </div>
  );
}
