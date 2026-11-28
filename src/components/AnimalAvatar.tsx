import React from 'react';
import { getSeasonalHatInfo, type AvatarConfig } from '../../shared/types.js';

interface Props {
  avatar: AvatarConfig;
  size?: number;
  themeId?: string;
}

export const AnimalAvatar: React.FC<Props> = ({ avatar, size = 84, themeId = 'christmas' }) => {
  const accent = avatar.accentColor || '#c8342b';
  const a = avatar.animal;
  const exp = avatar.expression;
  const hasSleeves = avatar.clothing === 'hoodie' || avatar.clothing === 'sweater';

  // Eye coordinates vary by animal silhouette (e.g., frog eyes sit on top!)
  const eyeY = a === 'frog' ? 29 : a === 'owl' ? 43 : 45;
  const leftEyeX = a === 'frog' ? 35 : 40;
  const rightEyeX = a === 'frog' ? 65 : 60;

  const renderBodyShape = () => {
    switch (a) {
      case 'penguin':
        return (
          <>
            {/* Flippers: tucked inside sleeves when wearing hoodie/sweater, peeking out cuffs! */}
            {!hasSleeves ? (
              <>
                <ellipse cx="22" cy="78" rx="7" ry="15" transform="rotate(24 22 78)" fill="#1f2a36" stroke="#18181b" strokeWidth="2" />
                <ellipse cx="78" cy="78" rx="7" ry="15" transform="rotate(-24 78 78)" fill="#1f2a36" stroke="#18181b" strokeWidth="2" />
              </>
            ) : (
              <>
                <ellipse cx="15" cy="90" rx="5" ry="4" transform="rotate(35 15 90)" fill="#1f2a36" stroke="#18181b" strokeWidth="1.6" />
                <ellipse cx="85" cy="90" rx="5" ry="4" transform="rotate(-35 85 90)" fill="#1f2a36" stroke="#18181b" strokeWidth="1.6" />
              </>
            )}
            {/* Sleek oval tuxedo torso */}
            <ellipse cx="50" cy="79" rx="23" ry="20" fill="#23303d" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="82" rx="15" ry="16" fill="#ffffff" />
            {/* Orange feet */}
            <ellipse cx="39" cy="95" rx="7" ry="3.5" fill="#f59e0b" stroke="#18181b" strokeWidth="1.5" />
            <ellipse cx="61" cy="95" rx="7" ry="3.5" fill="#f59e0b" stroke="#18181b" strokeWidth="1.5" />
          </>
        );
      case 'owl':
        return (
          <>
            {/* Feathered wings tucked into sleeves when wearing hoodie/sweater */}
            {!hasSleeves && (
              <>
                <path d="M27 68 Q14 78 24 92 Q32 88 32 76 Z" fill="#5c4a3c" stroke="#18181b" strokeWidth="2" />
                <path d="M73 68 Q86 78 76 92 Q68 88 68 76 Z" fill="#5c4a3c" stroke="#18181b" strokeWidth="2" />
              </>
            )}
            {/* Pear-shaped body */}
            <ellipse cx="50" cy="78" rx="22" ry="19" fill="#7c6652" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="81" rx="14" ry="14" fill="#efe6d8" />
            {/* Feather markings */}
            <path d="M43 76 L46 79 L49 76 M51 76 L54 79 L57 76 M46 83 L50 86 L54 83" fill="none" stroke="#9b836b" strokeWidth="1.8" strokeLinecap="round" />
          </>
        );
      case 'frog':
        return (
          <>
            <ellipse cx="50" cy="81" rx="24" ry="17" fill="#4aa045" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="84" rx="15" ry="12" fill="#d5f0b8" />
          </>
        );
      case 'panda':
        return (
          <>
            <ellipse cx="50" cy="81" rx="24" ry="18" fill="#ffffff" stroke="#18181b" strokeWidth="2" />
            {/* Distinct black panda shoulder band & arms */}
            <path d="M26 73 Q50 67 74 73 L76 83 Q50 77 24 83 Z" fill="#1f2328" />
          </>
        );
      case 'fox':
        return (
          <>
            <ellipse cx="50" cy="82" rx="21" ry="17" fill="#e06324" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="84" rx="12" ry="13" fill="#fff5e9" />
          </>
        );
      case 'cat':
        return (
          <>
            <ellipse cx="50" cy="82" rx="20" ry="17" fill="#f2a83b" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="84" rx="12" ry="12" fill="#fff3d6" />
          </>
        );
      case 'dog':
        return (
          <>
            <ellipse cx="50" cy="82" rx="23" ry="17" fill="#b97d4b" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="84" rx="13" ry="12" fill="#f7e5d0" />
          </>
        );
      case 'bunny':
        return (
          <>
            <ellipse cx="50" cy="82" rx="21" ry="17" fill="#efe9e2" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="84" rx="13" ry="12" fill="#ffffff" />
          </>
        );
      case 'lion':
        return (
          <>
            <ellipse cx="50" cy="82" rx="23" ry="17" fill="#e5a432" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="84" rx="13" ry="12" fill="#fbe5b6" />
          </>
        );
      case 'reindeer':
        return (
          <>
            <ellipse cx="50" cy="82" rx="22" ry="17" fill="#8d5524" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="84" rx="13" ry="12" fill="#f5e6d3" />
          </>
        );
      case 'turkey':
        return (
          <>
            {/* Fanned autumn tail feathers behind body */}
            <ellipse cx="26" cy="54" rx="9" ry="20" transform="rotate(-38 26 54)" fill="#c8342b" stroke="#18181b" strokeWidth="1.8" />
            <ellipse cx="38" cy="46" rx="9" ry="22" transform="rotate(-18 38 46)" fill="#d97706" stroke="#18181b" strokeWidth="1.8" />
            <ellipse cx="50" cy="43" rx="9" ry="23" fill="#eab308" stroke="#18181b" strokeWidth="1.8" />
            <ellipse cx="62" cy="46" rx="9" ry="22" transform="rotate(18 62 46)" fill="#d97706" stroke="#18181b" strokeWidth="1.8" />
            <ellipse cx="74" cy="54" rx="9" ry="20" transform="rotate(38 74 54)" fill="#c8342b" stroke="#18181b" strokeWidth="1.8" />
            {/* Plump brown turkey body */}
            <ellipse cx="50" cy="80" rx="23" ry="18" fill="#7c4a24" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="83" rx="13" ry="12" fill="#b07543" />
          </>
        );
      default:
        // Bear (broad sturdy shoulders)
        return (
          <>
            <ellipse cx="50" cy="81" rx="26" ry="18" fill="#8b5a34" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="84" rx="15" ry="12" fill="#d9b693" />
          </>
        );
    }
  };

  const renderClothing = () => {
    switch (avatar.clothing) {
      case 'hoodie':
        return (
          <g>
            {/* Left & Right Sleeves with cuffs */}
            <path d="M29 70 L15 84 L23 91 L32 80 Z" fill={accent} stroke="#18181b" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M71 70 L85 84 L77 91 L68 80 Z" fill={accent} stroke="#18181b" strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="17" y1="84" x2="23" y2="89" stroke="#fff" strokeWidth="2" />
            <line x1="83" y1="84" x2="77" y2="89" stroke="#fff" strokeWidth="2" />
            {/* Hoodie torso */}
            <path d="M27 71 Q50 63 73 71 L74 96 L26 96 Z" fill={accent} stroke="#18181b" strokeWidth="2" />
            {/* Hood collar trim */}
            <path d="M35 68 Q50 75 65 68" fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth="3.2" strokeLinecap="round" />
            {/* Drawstrings */}
            <line x1="44" y1="71" x2="43" y2="82" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="56" y1="71" x2="57" y2="82" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            {/* Front kangaroo pocket */}
            <path d="M37 86 L63 86 L66 95 L34 95 Z" fill="rgba(0,0,0,0.16)" stroke="#18181b" strokeWidth="1.4" />
          </g>
        );
      case 'sweater':
        return (
          <g>
            {/* Sleeves */}
            <path d="M28 71 L16 85 L24 91 L32 80 Z" fill={accent} stroke="#18181b" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M72 71 L84 85 L76 91 L68 80 Z" fill={accent} stroke="#18181b" strokeWidth="1.8" strokeLinejoin="round" />
            {/* Knit torso */}
            <path d="M27 71 Q50 64 73 71 L74 96 L26 96 Z" fill={accent} stroke="#18181b" strokeWidth="2" />
            {/* Ribbed collar */}
            <path d="M36 68 Q50 74 64 68" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            {/* Festive zigzag knit stripe */}
            <polyline points="29,82 35,78 41,82 47,78 53,82 59,78 65,82 71,78" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
            <line x1="27" y1="90" x2="73" y2="90" stroke="rgba(255,255,255,0.65)" strokeWidth="2.5" strokeDasharray="4 4" />
          </g>
        );
      case 'bowtie':
        return (
          <g>
            {/* Shirt collar */}
            <polygon points="38,67 50,73 43,77" fill="#fff" stroke="#18181b" strokeWidth="1.4" />
            <polygon points="62,67 50,73 57,77" fill="#fff" stroke="#18181b" strokeWidth="1.4" />
            <g transform="translate(50, 73)">
              <polygon points="0,0 -11,-6 -11,6" fill={accent} stroke="#18181b" strokeWidth="1.5" />
              <polygon points="0,0 11,-6 11,6" fill={accent} stroke="#18181b" strokeWidth="1.5" />
              <circle cx="0" cy="0" r="3" fill="#fff" stroke="#18181b" strokeWidth="1.2" />
            </g>
          </g>
        );
      case 'scarf':
        return (
          <g>
            <rect x="30" y="64" width="40" height="10" rx="5" fill={accent} stroke="#18181b" strokeWidth="1.8" />
            <line x1="36" y1="69" x2="64" y2="69" stroke="rgba(255,255,255,0.55)" strokeWidth="2" strokeDasharray="5 4" />
            <rect x="55" y="72" width="11" height="17" rx="3" fill={accent} stroke="#18181b" strokeWidth="1.8" />
            {/* Fringes */}
            <line x1="57" y1="89" x2="57" y2="94" stroke="#fff" strokeWidth="1.8" />
            <line x1="60.5" y1="89" x2="60.5" y2="94" stroke="#fff" strokeWidth="1.8" />
            <line x1="64" y1="89" x2="64" y2="94" stroke="#fff" strokeWidth="1.8" />
          </g>
        );
      case 'cape':
        return (
          <g>
            <path d="M35 68 Q50 73 65 68" fill="none" stroke="#f59e0b" strokeWidth="2.5" />
            <circle cx="50" cy="71" r="4" fill="#f59e0b" stroke="#18181b" strokeWidth="1.4" />
          </g>
        );
      default:
        return null;
    }
  };

  const renderHeadShape = () => {
    switch (a) {
      case 'owl':
        return (
          <>
            {/* Ear feather tufts */}
            <polygon points="27,32 28,17 41,28" fill="#5c4a3c" stroke="#18181b" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="73,32 72,17 59,28" fill="#5c4a3c" stroke="#18181b" strokeWidth="2" strokeLinejoin="round" />
            {/* Round owl head */}
            <ellipse cx="50" cy="45" rx="23" ry="20" fill="#7c6652" stroke="#18181b" strokeWidth="2" />
            {/* Signature owl facial discs */}
            <circle cx="40" cy="44" r="10.5" fill="#f5efe6" stroke="#5c4a3c" strokeWidth="1.4" />
            <circle cx="60" cy="44" r="10.5" fill="#f5efe6" stroke="#5c4a3c" strokeWidth="1.4" />
          </>
        );
      case 'penguin':
        return (
          <>
            {/* Tall rounded penguin head */}
            <ellipse cx="50" cy="45" rx="21" ry="21" fill="#23303d" stroke="#18181b" strokeWidth="2" />
            {/* White heart-shaped face mask */}
            <path d="M50 38 C42 30 31 36 33 49 C35 59 44 64 50 64 C56 64 65 59 67 49 C69 36 58 30 50 38 Z" fill="#ffffff" />
          </>
        );
      case 'frog':
        return (
          <>
            {/* Wide flattened frog head */}
            <ellipse cx="50" cy="49" rx="26" ry="16" fill="#4aa045" stroke="#18181b" strokeWidth="2" />
            {/* Big protruding eyes perched on top */}
            <circle cx="35" cy="30" r="10.5" fill="#4aa045" stroke="#18181b" strokeWidth="2" />
            <circle cx="65" cy="30" r="10.5" fill="#4aa045" stroke="#18181b" strokeWidth="2" />
            <circle cx="35" cy="30" r="7" fill="#ffffff" />
            <circle cx="65" cy="30" r="7" fill="#ffffff" />
            {/* Rosy frog cheeks */}
            <circle cx="31" cy="51" r="4" fill="#f472b6" opacity="0.55" />
            <circle cx="69" cy="51" r="4" fill="#f472b6" opacity="0.55" />
          </>
        );
      case 'dog':
        return (
          <>
            {/* Big floppy side ears */}
            <ellipse cx="22" cy="48" rx="8.5" ry="15" transform="rotate(14 22 48)" fill="#6b4226" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="78" cy="48" rx="8.5" ry="15" transform="rotate(-14 78 48)" fill="#6b4226" stroke="#18181b" strokeWidth="2" />
            {/* Puppy head */}
            <ellipse cx="50" cy="47" rx="22" ry="20" fill="#b97d4b" stroke="#18181b" strokeWidth="2" />
            {/* Cute brown spot over left eye */}
            <ellipse cx="40" cy="44" rx="8" ry="7" fill="#7c4a26" opacity="0.7" />
            {/* Broad muzzle */}
            <ellipse cx="50" cy="54" rx="13" ry="9" fill="#f7e5d0" />
          </>
        );
      case 'panda':
        return (
          <>
            {/* Round black ears */}
            <circle cx="29" cy="29" r="9" fill="#1f2328" stroke="#18181b" strokeWidth="2" />
            <circle cx="71" cy="29" r="9" fill="#1f2328" stroke="#18181b" strokeWidth="2" />
            {/* Chubby snow-white head */}
            <ellipse cx="50" cy="48" rx="25" ry="20" fill="#ffffff" stroke="#18181b" strokeWidth="2" />
            {/* Tilted black panda eye patches */}
            <ellipse cx="39" cy="45" rx="7.5" ry="5.8" transform="rotate(-18 39 45)" fill="#1f2328" />
            <ellipse cx="61" cy="45" rx="7.5" ry="5.8" transform="rotate(18 61 45)" fill="#1f2328" />
          </>
        );
      case 'fox':
        return (
          <>
            {/* Tall pointed fox ears */}
            <polygon points="24,42 29,15 44,31" fill="#e06324" stroke="#18181b" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="28,36 31,22 39,31" fill="#2c1b12" />
            <polygon points="76,42 71,15 56,31" fill="#e06324" stroke="#18181b" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="72,36 69,22 61,31" fill="#2c1b12" />
            {/* Pointed triangular fox face with fluffy cheeks */}
            <path d="M23 47 Q26 28 50 28 Q74 28 77 47 Q72 58 50 66 Q28 58 23 47 Z" fill="#e06324" stroke="#18181b" strokeWidth="2" />
            {/* White cheek tufts */}
            <path d="M24 48 Q34 49 43 57 L50 65 L29 57 Z" fill="#fff5e9" />
            <path d="M76 48 Q66 49 57 57 L50 65 L71 57 Z" fill="#fff5e9" />
          </>
        );
      case 'cat':
        return (
          <>
            <polygon points="25,41 30,18 44,32" fill="#f2a83b" stroke="#18181b" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="30,36 32,24 40,32" fill="#f48fb1" />
            <polygon points="75,41 70,18 56,32" fill="#f2a83b" stroke="#18181b" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="70,36 68,24 60,32" fill="#f48fb1" />
            <ellipse cx="50" cy="47" rx="22" ry="19" fill="#f2a83b" stroke="#18181b" strokeWidth="2" />
            {/* Cat whiskers */}
            <line x1="18" y1="48" x2="32" y2="50" stroke="#18181b" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="17" y1="53" x2="31" y2="53" stroke="#18181b" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="82" y1="48" x2="68" y2="50" stroke="#18181b" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="83" y1="53" x2="69" y2="53" stroke="#18181b" strokeWidth="1.5" strokeLinecap="round" />
          </>
        );
      case 'bunny':
        return (
          <>
            <ellipse cx="37" cy="18" rx="6.5" ry="17" transform="rotate(-8 37 18)" fill="#efe9e2" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="37" cy="19" rx="3" ry="11" transform="rotate(-8 37 19)" fill="#f3a6b8" />
            <ellipse cx="63" cy="18" rx="6.5" ry="17" transform="rotate(8 63 18)" fill="#efe9e2" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="63" cy="19" rx="3" ry="11" transform="rotate(8 63 19)" fill="#f3a6b8" />
            <ellipse cx="50" cy="48" rx="22" ry="19" fill="#efe9e2" stroke="#18181b" strokeWidth="2" />
            <circle cx="34" cy="52" r="4" fill="#f3a6b8" opacity="0.5" />
            <circle cx="66" cy="52" r="4" fill="#f3a6b8" opacity="0.5" />
          </>
        );
      case 'lion':
        return (
          <>
            {/* Scalloped fluffy mane */}
            <circle cx="50" cy="46" r="29" fill="#a85517" stroke="#18181b" strokeWidth="2" strokeDasharray="8 3" />
            <circle cx="31" cy="29" r="7" fill="#e5a432" stroke="#18181b" strokeWidth="1.8" />
            <circle cx="69" cy="29" r="7" fill="#e5a432" stroke="#18181b" strokeWidth="1.8" />
            <ellipse cx="50" cy="47" rx="20" ry="18" fill="#e5a432" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="54" rx="11" ry="8" fill="#fdf0d2" />
          </>
        );
      case 'reindeer':
        return (
          <>
            {/* Branching antlers */}
            <path d="M36 30 L28 11 M28 18 L21 15 M31 22 L38 14" fill="none" stroke="#4a2c11" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M64 30 L72 11 M72 18 L79 15 M69 22 L62 14" fill="none" stroke="#4a2c11" strokeWidth="3.2" strokeLinecap="round" />
            {/* Side ears */}
            <ellipse cx="26" cy="36" rx="7" ry="4" transform="rotate(-22 26 36)" fill="#8d5524" stroke="#18181b" strokeWidth="1.8" />
            <ellipse cx="74" cy="36" rx="7" ry="4" transform="rotate(22 74 36)" fill="#8d5524" stroke="#18181b" strokeWidth="1.8" />
            <ellipse cx="50" cy="48" rx="20" ry="19" fill="#8d5524" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="54" rx="11" ry="8" fill="#f5e6d3" />
          </>
        );
      case 'turkey':
        return (
          <>
            <ellipse cx="50" cy="48" rx="18" ry="17" fill="#7c4a24" stroke="#18181b" strokeWidth="2" />
            {/* Red turkey snood/wattle */}
            <path d="M53 52 Q59 57 55 64 Q51 64 51 56 Z" fill="#dc2626" stroke="#18181b" strokeWidth="1.2" />
          </>
        );
      default:
        // Bear
        return (
          <>
            <circle cx="29" cy="29" r="9" fill="#8b5a34" stroke="#18181b" strokeWidth="2" />
            <circle cx="29" cy="29" r="4.5" fill="#5e3b21" />
            <circle cx="71" cy="29" r="9" fill="#8b5a34" stroke="#18181b" strokeWidth="2" />
            <circle cx="71" cy="29" r="4.5" fill="#5e3b21" />
            <ellipse cx="50" cy="47" rx="24" ry="20" fill="#8b5a34" stroke="#18181b" strokeWidth="2" />
            <ellipse cx="50" cy="54" rx="13" ry="9" fill="#e5c6a8" />
          </>
        );
    }
  };

  const renderEyesAndMouth = () => {
    const isPanda = a === 'panda';
    const pupilFill = isPanda ? '#ffffff' : '#18181b';
    const noseY = a === 'frog' ? 46 : 51;
    const mouthY = a === 'frog' ? 54 : 56;

    return (
      <>
        {/* Eyes */}
        {exp === 'happy' ? (
          <>
            <circle cx={leftEyeX} cy={eyeY} r={a === 'owl' ? 4.4 : 3.5} fill={pupilFill} />
            <circle cx={rightEyeX} cy={eyeY} r={a === 'owl' ? 4.4 : 3.5} fill={pupilFill} />
            <circle cx={leftEyeX + 1.2} cy={eyeY - 1.2} r="1.2" fill="#fff" />
            <circle cx={rightEyeX + 1.2} cy={eyeY - 1.2} r="1.2" fill="#fff" />
          </>
        ) : exp === 'cheering' ? (
          <>
            <path d={`M${leftEyeX - 4} ${eyeY + 1} Q${leftEyeX} ${eyeY - 5} ${leftEyeX + 4} ${eyeY + 1}`} fill="none" stroke={pupilFill} strokeWidth="2.6" strokeLinecap="round" />
            <path d={`M${rightEyeX - 4} ${eyeY + 1} Q${rightEyeX} ${eyeY - 5} ${rightEyeX + 4} ${eyeY + 1}`} fill="none" stroke={pupilFill} strokeWidth="2.6" strokeLinecap="round" />
          </>
        ) : exp === 'shocked' ? (
          <>
            <circle cx={leftEyeX} cy={eyeY} r="5.2" fill="#fff" stroke="#18181b" strokeWidth="1.8" />
            <circle cx={leftEyeX} cy={eyeY} r="2.1" fill="#18181b" />
            <circle cx={rightEyeX} cy={eyeY} r="5.2" fill="#fff" stroke="#18181b" strokeWidth="1.8" />
            <circle cx={rightEyeX} cy={eyeY} r="2.1" fill="#18181b" />
          </>
        ) : exp === 'smug' ? (
          <>
            <path d={`M${leftEyeX - 5} ${eyeY - 1} L${leftEyeX + 5} ${eyeY - 1}`} stroke={pupilFill} strokeWidth="2.6" strokeLinecap="round" />
            <circle cx={leftEyeX} cy={eyeY + 1.2} r="2.2" fill={pupilFill} />
            <path d={`M${rightEyeX - 5} ${eyeY - 1} L${rightEyeX + 5} ${eyeY - 1}`} stroke={pupilFill} strokeWidth="2.6" strokeLinecap="round" />
            <circle cx={rightEyeX} cy={eyeY + 1.2} r="2.2" fill={pupilFill} />
          </>
        ) : exp === 'thinking' ? (
          <>
            <circle cx={leftEyeX} cy={eyeY} r="3.4" fill={pupilFill} />
            <circle cx={rightEyeX} cy={eyeY} r="3.4" fill={pupilFill} />
            <path d={`M${leftEyeX - 5} ${eyeY - 6} L${leftEyeX + 4} ${eyeY - 4}`} stroke="#18181b" strokeWidth="2.2" strokeLinecap="round" />
            <path d={`M${rightEyeX - 4} ${eyeY - 5} L${rightEyeX + 5} ${eyeY - 8}`} stroke="#18181b" strokeWidth="2.2" strokeLinecap="round" />
          </>
        ) : exp === 'mad' ? (
          <>
            <circle cx={leftEyeX} cy={eyeY + 1} r="3.4" fill={pupilFill} />
            <circle cx={rightEyeX} cy={eyeY + 1} r="3.4" fill={pupilFill} />
            <path d={`M${leftEyeX - 5} ${eyeY - 6} L${leftEyeX + 5} ${eyeY - 2}`} stroke="#18181b" strokeWidth="2.8" strokeLinecap="round" />
            <path d={`M${rightEyeX + 5} ${eyeY - 6} L${rightEyeX - 5} ${eyeY - 2}`} stroke="#18181b" strokeWidth="2.8" strokeLinecap="round" />
          </>
        ) : (
          // nervous
          <>
            <circle cx={leftEyeX} cy={eyeY} r="3.5" fill={pupilFill} />
            <circle cx={rightEyeX} cy={eyeY} r="3.5" fill={pupilFill} />
            <path d="M72 34 Q77 40 72 44 Q67 40 72 34 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="1" />
          </>
        )}

        {/* Nose / Beak */}
        {a === 'owl' || a === 'penguin' || a === 'turkey' ? (
          <polygon points="45,48 55,48 50,55" fill="#f59e0b" stroke="#18181b" strokeWidth="1.4" strokeLinejoin="round" />
        ) : a === 'reindeer' ? (
          <circle cx="50" cy={noseY} r="5.2" fill="#dc2626" stroke="#18181b" strokeWidth="1.4" />
        ) : a === 'frog' ? (
          <>
            <circle cx="46" cy={noseY} r="1.4" fill="#18181b" />
            <circle cx="54" cy={noseY} r="1.4" fill="#18181b" />
          </>
        ) : a === 'cat' || a === 'bunny' ? (
          <polygon points="46,49 54,49 50,53.5" fill="#f472b6" stroke="#18181b" strokeWidth="1.2" />
        ) : (
          <ellipse cx="50" cy={noseY} rx={a === 'dog' ? 5 : 4} ry="3" fill="#18181b" />
        )}

        {/* Mouth */}
        {exp === 'cheering' ? (
          <path d={`M41 ${mouthY - 1} Q50 ${mouthY + 10} 59 ${mouthY - 1} Z`} fill="#c8342b" stroke="#18181b" strokeWidth="1.6" />
        ) : exp === 'shocked' ? (
          <circle cx="50" cy={mouthY + 2} r="4.2" fill="#18181b" />
        ) : exp === 'mad' ? (
          <path d={`M42 ${mouthY + 4} Q50 ${mouthY - 3} 58 ${mouthY + 4}`} fill="none" stroke="#18181b" strokeWidth="2.5" strokeLinecap="round" />
        ) : exp === 'thinking' ? (
          <path d={`M45 ${mouthY + 1} Q50 ${mouthY} 56 ${mouthY + 2}`} fill="none" stroke="#18181b" strokeWidth="2.2" strokeLinecap="round" />
        ) : exp === 'nervous' ? (
          <path d={`M42 ${mouthY + 2} Q46 ${mouthY - 2} 50 ${mouthY + 2} Q54 ${mouthY - 2} 58 ${mouthY + 2}`} fill="none" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />
        ) : exp === 'smug' ? (
          <path d={`M43 ${mouthY} Q52 ${mouthY + 5} 59 ${mouthY - 2}`} fill="none" stroke="#18181b" strokeWidth="2.2" strokeLinecap="round" />
        ) : (
          <path d={`M${a === 'frog' ? 37 : 43} ${mouthY - 1} Q50 ${mouthY + 6} ${a === 'frog' ? 63 : 57} ${mouthY - 1}`} fill="none" stroke="#18181b" strokeWidth="2.2" strokeLinecap="round" />
        )}
      </>
    );
  };

  const renderAccessory = () => {
    const hatShift = a === 'frog' ? 'translate(0, -6)' : '';
    switch (avatar.accessory) {
      case 'crown':
        return (
          <polygon
            transform={hatShift}
            points="35,27 39,12 46,20 50,10 54,20 61,12 65,27"
            fill="#f59e0b"
            stroke="#18181b"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        );
      case 'seasonal_hat': {
        const { variant } = getSeasonalHatInfo(themeId);
        if (variant === 'santa') {
          return (
            <g transform={hatShift}>
              <path d="M30 28 Q50 4 72 22 L66 28 Z" fill="#c8342b" stroke="#18181b" strokeWidth="2" />
              <rect x="28" y="24" width="42" height="7" rx="3.5" fill="#fff" stroke="#18181b" strokeWidth="1.6" />
              <circle cx="73" cy="21" r="5" fill="#fff" stroke="#18181b" strokeWidth="1.6" />
            </g>
          );
        }
        if (variant === 'pilgrim') {
          return (
            <g transform={hatShift}>
              <ellipse cx="50" cy="27" rx="26" ry="5" fill="#27272a" stroke="#18181b" strokeWidth="1.8" />
              <path d="M34 26 L38 7 L62 7 L66 26 Z" fill="#27272a" stroke="#18181b" strokeWidth="2" strokeLinejoin="round" />
              <rect x="35" y="19" width="30" height="5" fill="#d97706" />
              <rect x="45" y="18" width="10" height="7" rx="1.5" fill="#f59e0b" stroke="#18181b" strokeWidth="1.5" />
            </g>
          );
        }
        if (variant === 'party') {
          return (
            <g transform={hatShift}>
              <polygon points="36,27 50,4 64,27" fill={accent} stroke="#18181b" strokeWidth="2" strokeLinejoin="round" />
              <circle cx="50" cy="5" r="4" fill="#f59e0b" stroke="#18181b" strokeWidth="1.4" />
            </g>
          );
        }
        // Baseball cap (default / classic)
        return (
          <g transform={hatShift}>
            <path d="M30 27 A20 17 0 0 1 70 27 Z" fill={accent} stroke="#18181b" strokeWidth="2" />
            <path d="M27 27 Q50 22 77 27 Q68 32 48 30 Z" fill={accent} stroke="#18181b" strokeWidth="1.8" />
            <circle cx="50" cy="10" r="2.6" fill="#fff" stroke="#18181b" strokeWidth="1.2" />
          </g>
        );
      }
      case 'glasses':
        return (
          <g>
            <rect x={leftEyeX - 8} y={eyeY - 6} width="16" height="11" rx="4" fill="rgba(255,255,255,0.28)" stroke="#1f2937" strokeWidth="2.4" />
            <rect x={rightEyeX - 8} y={eyeY - 6} width="16" height="11" rx="4" fill="rgba(255,255,255,0.28)" stroke="#1f2937" strokeWidth="2.4" />
            <line x1={leftEyeX + 8} y1={eyeY - 1} x2={rightEyeX - 8} y2={eyeY - 1} stroke="#1f2937" strokeWidth="2.4" />
          </g>
        );
      case 'bow':
        return (
          <g transform="translate(65, 25) rotate(18)">
            <polygon points="0,0 -10,-6 -10,6" fill={accent} stroke="#18181b" strokeWidth="1.5" />
            <polygon points="0,0 10,-6 10,6" fill={accent} stroke="#18181b" strokeWidth="1.5" />
            <circle cx="0" cy="0" r="3" fill="#ffffff" stroke="#18181b" strokeWidth="1.2" />
          </g>
        );
      case 'headphones':
        return (
          <g>
            <path d="M24 44 A26 26 0 0 1 76 44" fill="none" stroke="#1f2937" strokeWidth="4" strokeLinecap="round" />
            <rect x="19" y="38" width="8" height="15" rx="4" fill={accent} stroke="#18181b" strokeWidth="1.8" />
            <rect x="73" y="38" width="8" height="15" rx="4" fill={accent} stroke="#18181b" strokeWidth="1.8" />
          </g>
        );
      default:
        return null;
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={`${avatar.animal} avatar`}
      style={{ display: 'block', flexShrink: 0 }}
    >
      <circle cx="50" cy="52" r="46" fill="#f3ede2" stroke="rgba(0,0,0,0.08)" strokeWidth="2" />
      {avatar.clothing === 'cape' && (
        <path d="M30 68 L70 68 L85 96 L15 96 Z" fill={accent} stroke="#18181b" strokeWidth="2" />
      )}
      {renderBodyShape()}
      {renderClothing()}
      {renderHeadShape()}
      {renderEyesAndMouth()}
      {renderAccessory()}
    </svg>
  );
};
