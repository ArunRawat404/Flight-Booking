import type { ReactNode } from 'react';

/**
 * Small travel posters, one landmark for each city.
 * Flat shapes, light from the left: every building has a base colour and a darker right side.
 */
interface Poster {
  sky: string;
  sun: string;
  landmark: string;
  /** Colour and height of the ground, to continue it on both sides of a wide banner. */
  ground: [color: string, y: number];
  art: ReactNode;
}

const POSTERS: Record<string, Poster> = {
  DEL: {
    sky: '#ffb61c', sun: '#fff1c9', landmark: 'India Gate', ground: ['#0e6360', 312],
    art: (
      <>
        <path d="M0 318C90 300 220 300 320 318V400H0Z" fill="#0e6360" />
        <path d="M132 400L150 318H170L188 400Z" fill="#ffdb80" />
        <path d="M84 318V150H76V132H92V112H110V96H210V112H228V132H244V150H236V318H196V216C196 192 180 178 160 178C140 178 124 192 124 216V318Z" fill="#d2401d" />
        <path d="M210 96V112H228V132H244V150H236V318H196V216C196 196 185 183 170 179V96Z" fill="#a62f12" />
        <path d="M76 150H244V158H76Z" fill="#8a260e" />
        <path d="M0 318C24 290 52 292 70 318ZM250 318C268 290 300 288 320 312V318Z" fill="#0b4f4d" />
      </>
    ),
  },
  BOM: {
    sky: '#95d0ca', sun: '#fff1c9', landmark: 'Gateway of India', ground: ['#0e6360', 306],
    art: (
      <>
        <path d="M0 306H320V400H0Z" fill="#0e6360" />
        <path d="M0 330C40 322 80 338 120 330S200 322 240 330 300 338 320 330V340C300 348 280 340 240 340S160 332 120 340 40 332 0 340ZM0 366C40 358 80 374 120 366S200 358 240 366 300 374 320 366V374C300 382 280 374 240 374S160 366 120 374 40 366 0 374Z" fill="#2e9690" />
        <path d="M44 306V176H92V150H228V176H276V306H236V238C236 226 228 218 218 218S200 226 200 238V306H188V220C188 200 176 188 160 188S132 200 132 220V306H120V238C120 226 112 218 102 218S84 226 84 238V306Z" fill="#ffc845" />
        <path d="M228 150V176H276V306H236V238C236 226 228 218 218 218S200 226 200 238V306H188V220C188 204 181 193 170 189V150Z" fill="#f29f05" />
        <path d="M92 150V120H100V112C100 104 108 100 112 92C116 100 124 104 124 112V120H132V150ZM188 150V120H196V112C196 104 204 100 208 92C212 100 220 104 220 112V120H228V150Z" fill="#b86e00" />
        <path d="M36 306H284V314H36Z" fill="#8a5200" />
      </>
    ),
  },
  BLR: {
    sky: '#ffdb80', sun: '#ffffff', landmark: 'Vidhana Soudha', ground: ['#167a76', 312],
    art: (
      <>
        <path d="M0 312H320V400H0Z" fill="#167a76" />
        <path d="M24 312V212H40V200H280V212H296V312Z" fill="#fff7e3" />
        <path d="M200 200H280V212H296V312H200Z" fill="#e6d3a4" />
        <g fill="#0b4f4d">{Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${36 + i * 23} 306V242C${36 + i * 23} 232 ${52 + i * 23} 232 ${52 + i * 23} 242V306Z`} />)}</g>
        <path d="M110 200V168H210V200Z" fill="#fff7e3" /><path d="M170 168H210V200H170Z" fill="#e6d3a4" />
        <path d="M122 168C122 128 148 116 160 92C172 116 198 128 198 168Z" fill="#d2401d" />
        <path d="M160 92C172 116 198 128 198 168H166C172 140 170 116 160 92Z" fill="#a62f12" />
        <path d="M158 72H162V96H158Z" fill="#082f2f" />
        <path d="M48 200C48 182 60 178 64 166C68 178 80 182 80 200ZM240 200C240 182 252 178 256 166C260 178 272 182 272 200Z" fill="#d2401d" />
        <path d="M84 312H236L264 400H56Z" fill="#ffebb8" /><path d="M78 334H242V342H75ZM68 362H252V370H66Z" fill="#d9bd7c" />
      </>
    ),
  },
  MAA: {
    sky: '#f5805f', sun: '#ffdb80', landmark: 'Temple gopuram', ground: ['#0a3f3e', 322],
    art: (
      <>
        <path d="M0 322H320V400H0Z" fill="#0a3f3e" />
        <path d="M84 322L92 270H98L104 232H110L116 196H122L128 164H134L138 138H182L186 164H192L198 196H204L210 232H216L222 270H228L236 322Z" fill="#167a76" />
        <path d="M160 138H182L186 164H192L198 196H204L210 232H216L222 270H228L236 322H160Z" fill="#0b4f4d" />
        <path d="M92 270H228V278H92ZM104 232H216V240H104ZM116 196H204V203H116ZM128 164H192V170H128Z" fill="#ffb61c" />
        <path d="M136 138C132 120 146 112 160 112S188 120 184 138Z" fill="#ffc845" />
        <path d="M144 112V98H148V112ZM158 112V94H162V112ZM172 112V98H176V112Z" fill="#fff1c9" />
        <path d="M144 322V292C144 282 152 276 160 276S176 282 176 292V322Z" fill="#ffdb80" />
        <g stroke="#082f2f" strokeWidth="6" fill="none" strokeLinecap="round">
          <path d="M44 330C50 290 42 262 52 232" />
          <path d="M52 232C36 222 22 226 16 240M52 232C44 212 30 208 18 212M52 232C62 212 78 212 86 218M52 232C68 226 80 234 84 246" />
          <path d="M282 330C276 300 284 282 276 260" />
          <path d="M276 260C262 250 250 254 244 266M276 260C270 244 258 240 248 244M276 260C286 244 300 244 306 250M276 260C290 256 300 262 304 272" />
        </g>
      </>
    ),
  },
  CCU: {
    sky: '#5db4ad', sun: '#ffebb8', landmark: 'Howrah Bridge', ground: ['#0b4f4d', 300],
    art: (
      <>
        <path d="M0 270C60 250 110 262 160 256S270 250 320 264V310H0Z" fill="#2e9690" />
        <path d="M0 300H320V400H0Z" fill="#0b4f4d" />
        <path d="M0 330C40 322 80 338 120 330S200 322 240 330 300 338 320 330V338C300 346 280 338 240 338S160 330 120 338 40 330 0 338Z" fill="#167a76" />
        <g stroke="#06201f" strokeWidth="6" fill="none" strokeLinejoin="round">
          <path d="M-10 250L74 128L160 210L246 128L330 250" />
          <path d="M-10 272H330M74 128V300M246 128V300" strokeWidth="8" />
          <path d="M20 206V272M48 166V272M100 153V272M130 182V272M160 210V272M190 182V272M220 153V272M272 166V272M300 206V272" strokeWidth="3" />
          <path d="M20 272L48 166M48 272L74 128M74 272L100 153M100 272L130 182M130 272L160 210M190 272L160 210M220 272L190 182M246 272L220 153M272 272L246 128M300 272L272 166" strokeWidth="3" />
        </g>
        <path d="M62 300H86V346H62ZM234 300H258V346H234Z" fill="#06201f" />
        <path d="M128 352H206L194 374H142Z" fill="#d2401d" /><path d="M164 352V316L190 348H164Z" fill="#ffc845" />
      </>
    ),
  },
  HYD: {
    sky: '#ffc845', sun: '#fff7e3', landmark: 'Charminar', ground: ['#8a260e', 324],
    art: (
      <>
        <path d="M0 324H320V400H0Z" fill="#8a260e" />
        <path d="M0 324C30 300 56 306 70 324ZM248 324C268 302 298 300 320 318V324Z" fill="#b03214" />
        <path d="M92 324V186H228V324H190V262C190 236 174 222 160 210C146 222 130 236 130 262V324Z" fill="#0e6360" />
        <path d="M160 186H228V324H190V262C190 236 174 222 160 210Z" fill="#0a3f3e" />
        <path d="M84 178H236V190H84Z" fill="#ffebb8" /><path d="M100 160H220V178H100Z" fill="#167a76" />
        {[74, 210].map((x) => (
          <g key={x}>
            <path d={`M${x} 324V120H${x + 36}V324Z`} fill="#167a76" />
            <path d={`M${x + 20} 120H${x + 36}V324H${x + 20}Z`} fill="#0b4f4d" />
            <path d={`M${x - 5} 196H${x + 41}V206H${x - 5}ZM${x - 5} 148H${x + 41}V157H${x - 5}ZM${x - 5} 114H${x + 41}V122H${x - 5}Z`} fill="#ffebb8" />
            <path d={`M${x + 2} 114C${x + 2} 92 ${x + 14} 86 ${x + 18} 68C${x + 22} 86 ${x + 34} 92 ${x + 34} 114Z`} fill="#d2401d" />
          </g>
        ))}
      </>
    ),
  },
};

const DEFAULT_POSTER: Poster = {
  sky: '#ffc845', sun: '#fff7e3', landmark: 'Hills', ground: ['#0e6360', 330],
  art: (
    <>
      <path d="M0 290C60 220 110 250 160 210C210 170 270 240 320 220V400H0Z" fill="#e5683a" />
      <path d="M0 340C80 290 180 330 320 290V400H0Z" fill="#0e6360" />
    </>
  ),
};

/** A tall card, or with wide a banner which shows the whole landmark. */
export function CityPoster({ code, wide = false, className = '' }: { code: string; wide?: boolean; className?: string }) {
  const poster = POSTERS[code] ?? DEFAULT_POSTER;
  const [ground, horizon] = poster.ground;
  return (
    <svg viewBox={wide ? '-70 64 460 270' : '0 0 320 400'} preserveAspectRatio="xMidYMax slice" className={className} role="img" aria-label={poster.landmark}>
      <rect x="-800" y="-400" width="1920" height="1200" fill={poster.sky} />
      <circle cx={wide ? 300 : 232} cy="120" r="52" fill={poster.sun} />
      <rect x="-800" y={horizon} width="1920" height="600" fill={ground} />
      {poster.art}
    </svg>
  );
}
