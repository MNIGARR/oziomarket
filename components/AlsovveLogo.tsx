import css from "./GiftBox.module.css";

/** Alsovve loqosu: ucu ürəyə çevrilən bantlı qutu. Rəngini mətndən götürür. */
export default function AlsovveLogo({ className }: { className?: string }) {
  return (
    <svg className={className ? `${css.logo} ${className}` : css.logo} viewBox="60 80 1200 755" role="img" aria-label="Alsovve">
      <path className={css.blush} d="M610 392h78v194h-78zM706 392H925V560C850 520 790 440 706 392Z" />
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path strokeWidth="17" strokeLinecap="butt" d="M446 586V381H698L934 379V512M934 556V594M601 384V584M697 384V586"/>
      <path strokeWidth="15" d="M690 354C668 262 602 166 527 167C480 170 432 218 425 262C420 312 455 336 508 340"/>
      <path strokeWidth="15" d="M1106 526C1072 498 1060 444 1086 437C1108 432 1120 454 1122 470C1130 446 1158 428 1175 441C1193 462 1160 508 1106 536"/>
      </g>
      <g fill="currentColor">
      <path d="M700 352C706 232 782 99 872 98C962 98 972 192 916 256C868 306 790 346 716 368C788 326 862 270 894 214C930 150 908 126 880 129C802 138 732 242 712 352Z"/>
      <path d="M430 236C486 218 548 262 694 356C612 334 556 286 516 262C486 245 458 242 430 250Z"/>
      <path d="M694 350C560 330 446 334 396 384C338 448 300 542 188 543C250 566 316 540 368 456C414 374 470 350 694 370Z"/>
      <path d="M722 360C800 346 852 288 948 275C1042 266 1070 338 1032 402C1008 438 974 458 948 470C988 424 1024 372 1006 336C982 298 922 308 870 326C822 346 780 366 722 370Z"/>
      <path d="M694 366C790 384 858 502 930 542C998 574 1062 562 1108 524C1070 580 990 592 914 562C836 524 772 424 700 386Z"/>
      <ellipse cx="703" cy="361" rx="17" ry="13"/></g>
      <path d="M196 742C150 716 92 752 92 786C96 818 138 806 152 744" fill="none" stroke="currentColor" strokeWidth="9" />
      <text x="118" y="812" textLength="1112" lengthAdjust="spacingAndGlyphs" fill="currentColor">ALSOVVE</text>
    </svg>
  );
}
