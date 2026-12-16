'use client';

import { useState, type CSSProperties } from 'react';
import Image from 'next/image';
import type { Product } from '@/lib/products';

interface ProductArtProps {
  product: Product;
  large?: boolean;
  className?: string;
}

export function ProductArt({ product, large = false, className = '' }: ProductArtProps) {
  const [imgError, setImgError] = useState(false);
  const [imgRatio, setImgRatio] = useState(1);

  // If an authorized real photograph exists locally and has not errored, render it
  if (product.imageUrl && !imgError) {
    return (
      <div
        className={`product-art product-art-photo ${large ? 'large' : ''} ${className}`}
        aria-label={`Photograph of ${product.name}`}
        role="img"
      >
        <div
          className="wm-canvas photo-watermark"
          style={{ '--wm-ratio': imgRatio } as CSSProperties}
        >
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            unoptimized={product.imageUrl.startsWith('/api/') || product.imageUrl.startsWith('data:')}
            sizes={large ? '460px' : '260px'}
            onLoad={(e) => {
              const { naturalWidth, naturalHeight } = e.currentTarget;
              if (naturalWidth && naturalHeight) setImgRatio(naturalWidth / naturalHeight);
            }}
            onError={() => setImgError(true)}
            priority={large}
          />
        </div>
      </div>
    );
  }

  // Render physical product silhouette fallback illustration
  return (
    <div
      className={`product-art product-art-fallback ${large ? 'large' : ''} ${className}`}
      aria-label={`Illustrative silhouette for ${product.name}`}
      role="img"
    >
      <ProductSilhouette product={product} />
    </div>
  );
}

function ProductSilhouette({ product }: { product: Product }) {
  switch (product.id) {
    case 'gl-101':
      return <AmericanSpiritSilhouette />;
    case 'gl-102':
      return <RawKingSizeSilhouette />;
    case 'gl-103':
      return <Boveda72Silhouette />;
    case 'gl-104':
      return <GravSpoonSilhouette />;
    case 'gl-105':
      return <XikarCutterSilhouette />;
    case 'gl-106':
      return <ClipperLighterSilhouette />;
    case 'gl-107':
      return <VuseAltoSilhouette />;
    case 'gl-108':
      return <ZynPouchSilhouette />;
    case 'gl-109':
      return <RawBlack114Silhouette />;
    case 'gl-110':
      return <Boveda62Silhouette />;
    default:
      return <DefaultSilhouette product={product} />;
  }
}

// ── 1. gl-101: Natural American Spirit Organic 20-Pack (Hard Pack Box) ────────
function AmericanSpiritSilhouette() {
  return (
    <svg viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="art-svg">
      <defs>
        <linearGradient id="nas-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#eaf5df" />
          <stop offset="60%" stopColor="#cadfc0" />
          <stop offset="100%" stopColor="#8fae83" />
        </linearGradient>
        <linearGradient id="nas-pack" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#b4d6a4" />
          <stop offset="50%" stopColor="#96be84" />
          <stop offset="100%" stopColor="#678d55" />
        </linearGradient>
        <linearGradient id="nas-lid" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#a3c892" />
          <stop offset="50%" stopColor="#88b276" />
          <stop offset="100%" stopColor="#6f985d" />
        </linearGradient>
        <linearGradient id="foil" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#dedede" />
          <stop offset="50%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cccccc" />
        </linearGradient>
        <filter id="shadow-nas" x="-10%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#2b4724" floodOpacity="0.25" />
        </filter>
      </defs>

      <rect width="280" height="200" fill="url(#nas-bg)" />

      {/* Ambient background glow */}
      <circle cx="140" cy="100" r="75" fill="#ffffff" opacity="0.3" filter="blur(16px)" />

      {/* Main 20-cigarette hard pack silhouette */}
      <g filter="url(#shadow-nas)">
        {/* Pack body */}
        <rect x="88" y="24" width="104" height="148" rx="6" fill="url(#nas-pack)" stroke="#4d6f3d" strokeWidth="1.2" />

        {/* Top inner foil peek */}
        <rect x="94" y="28" width="92" height="10" rx="2" fill="url(#foil)" opacity="0.85" />

        {/* Flip-top lid fold */}
        <rect x="88" y="24" width="104" height="42" rx="6" fill="url(#nas-lid)" stroke="#4d6f3d" strokeWidth="1.2" />
        {/* Lid cut line */}
        <path d="M88 66 H192" stroke="#3e5a30" strokeWidth="1.5" strokeDasharray="3 1" />

        {/* Top corner bevel lines (hard pack bevels) */}
        <line x1="94" y1="24" x2="94" y2="172" stroke="#ffffff" strokeWidth="0.8" opacity="0.4" />
        <line x1="186" y1="24" x2="186" y2="172" stroke="#344e2a" strokeWidth="0.8" opacity="0.3" />

        {/* Tax stamp / seal at top left */}
        <rect x="96" y="20" width="16" height="26" rx="2" fill="#d9534f" opacity="0.9" stroke="#902b28" strokeWidth="0.6" />
        <rect x="99" y="24" width="10" height="18" fill="#ffffff" opacity="0.75" />

        {/* Center circular emblem */}
        <circle cx="140" cy="108" r="24" fill="#fdfbf5" stroke="#719360" strokeWidth="1.5" />
        <circle cx="140" cy="108" r="21" fill="none" stroke="#b2cbb0" strokeWidth="0.8" strokeDasharray="2 2" />
        <text x="140" y="105" textAnchor="middle" fontSize="10" fontWeight="800" fill="#2d4a22" fontFamily="'Space Grotesk', sans-serif">NAS</text>
        <text x="140" y="117" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#587d4c" letterSpacing="0.08em">ORGANIC</text>

        {/* Lid label */}
        <text x="140" y="44" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#233a1b" letterSpacing="0.1em">CLASS A · 20 PACK</text>
        <text x="140" y="54" textAnchor="middle" fontSize="5.5" fontWeight="600" fill="#46633b" letterSpacing="0.06em">WHOLE LEAF TOBACCO</text>

        {/* Pack bottom typography */}
        <text x="140" y="146" textAnchor="middle" fontSize="7" fontWeight="700" fill="#27401f" letterSpacing="0.09em">FULL-BODIED</text>
        <text x="140" y="156" textAnchor="middle" fontSize="5.5" fontWeight="500" fill="#3c5b31" letterSpacing="0.04em">100% US GROWN</text>
      </g>

      {/* Clean caption badge */}
      <rect x="35" y="180" width="210" height="14" rx="7" fill="#1b3017" fillOpacity="0.7" />
      <text x="140" y="190" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#e2f5dc" letterSpacing="0.12em">
        ILLUSTRATIVE SILHOUETTE · 20-PACK HARD BOX
      </text>
    </svg>
  );
}

// ── 2. gl-102: RAW Classic King Size Slim Rolling Papers (110mm Booklet) ─────
function RawKingSizeSilhouette() {
  return (
    <svg viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="art-svg">
      <defs>
        <linearGradient id="raw-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff3db" />
          <stop offset="55%" stopColor="#f3deb9" />
          <stop offset="100%" stopColor="#ddbc8c" />
        </linearGradient>
        <linearGradient id="raw-kraft" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#d5af82" />
          <stop offset="50%" stopColor="#b99060" />
          <stop offset="100%" stopColor="#966e41" />
        </linearGradient>
        <filter id="shadow-raw" x="-10%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="7" stdDeviation="6" floodColor="#543616" floodOpacity="0.25" />
        </filter>
      </defs>

      <rect width="280" height="200" fill="url(#raw-bg)" />

      <g filter="url(#shadow-raw)">
        {/* Peeking rolling paper leaf from bottom of booklet */}
        <rect x="42" y="120" width="196" height="16" rx="2" fill="#fff9ee" stroke="#dfcbab" strokeWidth="0.8" opacity="0.95" />
        <line x1="50" y1="126" x2="230" y2="126" stroke="#cbb493" strokeWidth="0.5" strokeDasharray="3 3" opacity="0.6" />

        {/* Main booklet body */}
        <rect x="36" y="52" width="208" height="74" rx="4" fill="url(#raw-kraft)" stroke="#744f26" strokeWidth="1.2" />

        {/* Flap crease line across top */}
        <path d="M36 78 H244" stroke="#68421c" strokeWidth="1" strokeDasharray="2 2" />

        {/* Iconic interlocking die-cut slot */}
        <path d="M125 78 Q140 86 155 78" stroke="#503010" strokeWidth="1.2" fill="none" />

        {/* Red twine / tie cord motif */}
        <line x1="78" y1="52" x2="78" y2="126" stroke="#b22b1c" strokeWidth="1.6" />
        <circle cx="78" cy="80" r="3" fill="#b22b1c" />

        {/* RAW stencil lettering */}
        <text x="145" y="73" textAnchor="middle" fontSize="16" fontWeight="900" fill="#9c2415" fontFamily="'Space Grotesk', sans-serif" letterSpacing="0.1em">
          RAW
        </text>

        {/* Booklet typography */}
        <text x="145" y="96" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#3b220d" letterSpacing="0.1em">
          NATURAL UNREFINED
        </text>
        <text x="145" y="107" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#5c3817" letterSpacing="0.08em">
          CLASSIC · KING SIZE SLIM
        </text>
        <text x="145" y="118" textAnchor="middle" fontSize="5.5" fontWeight="600" fill="#7d532a">
          32 LEAVES · CRISS-CROSS WATERMARK
        </text>
      </g>

      {/* Caption badge */}
      <rect x="35" y="180" width="210" height="14" rx="7" fill="#361f0c" fillOpacity="0.75" />
      <text x="140" y="190" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#fae8cf" letterSpacing="0.12em">
        ILLUSTRATIVE SILHOUETTE · 110mm SLIM BOOKLET
      </text>
    </svg>
  );
}

// ── 3. gl-103: Boveda 72% RH 60g (4-Pack Humidity Sachet & Bundle) ───────────
function Boveda72Silhouette() {
  return (
    <svg viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="art-svg">
      <defs>
        <linearGradient id="bov-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e8f2f2" />
          <stop offset="55%" stopColor="#c5dedc" />
          <stop offset="100%" stopColor="#96beb9" />
        </linearGradient>
        <linearGradient id="sachet-kraft" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#eae6dc" />
          <stop offset="50%" stopColor="#d3ccc0" />
          <stop offset="100%" stopColor="#b6aca0" />
        </linearGradient>
        <filter id="shadow-bov" x="-10%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="7" stdDeviation="6" floodColor="#234542" floodOpacity="0.25" />
        </filter>
      </defs>

      <rect width="280" height="200" fill="url(#bov-bg)" />

      <g filter="url(#shadow-bov)">
        {/* Multipack rear sachets to show 4-pack bundle */}
        <rect x="62" y="24" width="144" height="120" rx="4" fill="#a8b8b4" opacity="0.45" stroke="#7e948f" strokeWidth="0.8" />
        <rect x="67" y="29" width="144" height="120" rx="4" fill="#bcc7c3" opacity="0.65" stroke="#8ca39e" strokeWidth="0.8" />

        {/* Front 60g sachet */}
        <rect x="72" y="34" width="144" height="124" rx="4" fill="url(#sachet-kraft)" stroke="#8e8376" strokeWidth="1.2" />

        {/* Crimped sealed perimeter margin (typical of Boveda sachets) */}
        <rect x="78" y="40" width="132" height="112" rx="2" fill="none" stroke="#9d9284" strokeWidth="0.8" strokeDasharray="3 2" />

        {/* 4-pack badge tag at upper right */}
        <rect x="162" y="42" width="44" height="12" rx="3" fill="#2d4e48" />
        <text x="184" y="50.5" textAnchor="middle" fontSize="5.5" fontWeight="700" fill="#ffffff" letterSpacing="0.06em">4-PACK</text>

        {/* Top brand mark */}
        <text x="144" y="60" textAnchor="middle" fontSize="9" fontWeight="800" fill="#3e2d1d" fontFamily="'Space Grotesk', sans-serif" letterSpacing="0.12em">
          BOVEDA
        </text>

        {/* Prominent circular hygrometer / RH seal */}
        <circle cx="144" cy="95" r="25" fill="#3a2818" stroke="#684a30" strokeWidth="1.5" />
        <circle cx="144" cy="95" r="22" fill="none" stroke="#c0a68d" strokeWidth="0.8" opacity="0.6" />
        <text x="144" y="99" textAnchor="middle" fontSize="16" fontWeight="900" fill="#f5eee6" fontFamily="'Space Grotesk', sans-serif">
          72%
        </text>
        <text x="144" y="108" textAnchor="middle" fontSize="5" fontWeight="700" fill="#dfcfbe" letterSpacing="0.08em">
          RH · 2-WAY
        </text>

        {/* Sachet footer typography */}
        <text x="144" y="132" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#3e2e1f" letterSpacing="0.08em">
          60 GRAMS · FOR CIGARS
        </text>
        <text x="144" y="141" textAnchor="middle" fontSize="5" fontWeight="500" fill="#675443">
          HUMIDITY CONTROL SACHET
        </text>
      </g>

      {/* Caption badge */}
      <rect x="35" y="180" width="210" height="14" rx="7" fill="#1b3633" fillOpacity="0.75" />
      <text x="140" y="190" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#d8eeec" letterSpacing="0.12em">
        ILLUSTRATIVE SILHOUETTE · 60g SACHET 4-PACK
      </text>
    </svg>
  );
}

// ── 4. gl-104: GRAV Classic Spoon Hand Pipe (4-inch Borosilicate Glass) ──────
function GravSpoonSilhouette() {
  return (
    <svg viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="art-svg">
      <defs>
        <linearGradient id="grav-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#edeafd" />
          <stop offset="55%" stopColor="#d3c7f3" />
          <stop offset="100%" stopColor="#9d8ee0" />
        </linearGradient>
        <linearGradient id="glass-body" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="35%" stopColor="#b4c2eb" stopOpacity="0.55" />
          <stop offset="70%" stopColor="#8191cb" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.75" />
        </linearGradient>
        <filter id="shadow-grav" x="-10%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#2e2759" floodOpacity="0.25" />
        </filter>
      </defs>

      <rect width="280" height="200" fill="url(#grav-bg)" />

      {/* Glass glow reflection */}
      <ellipse cx="140" cy="98" rx="85" ry="32" fill="#ffffff" opacity="0.3" filter="blur(14px)" />

      <g filter="url(#shadow-grav)">
        {/* Sculpted 4" Spoon Pipe Path: Bowl on left, stem in center, mouthpiece on right */}
        <path
          d="
            M 76 68
            C 52 68, 38 84, 38 102
            C 38 120, 52 136, 76 136
            C 92 136, 102 126, 114 113
            L 218 113
            C 228 114, 234 110, 234 102
            C 234 94, 228 90, 218 91
            L 114 91
            C 102 78, 92 68, 76 68
            Z
          "
          fill="url(#glass-body)"
          stroke="#554b8a"
          strokeWidth="1.5"
        />

        {/* Deep bowl chamber recess */}
        <ellipse cx="72" cy="102" rx="20" ry="16" fill="#2b254d" stroke="#5d509a" strokeWidth="1.2" />
        <ellipse cx="72" cy="102" rx="14" ry="10" fill="#1b1736" />

        {/* Carb hole indicator dot on side of bowl */}
        <circle cx="58" cy="80" r="3.5" fill="#a493de" stroke="#483d7c" strokeWidth="0.8" />

        {/* Glass specular highlight along upper edge of stem & bowl */}
        <path
          d="
            M 68 74
            C 82 74, 94 82, 106 94
            L 216 94
          "
          stroke="#ffffff"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.85"
        />

        {/* Lower curve glass highlight */}
        <path
          d="
            M 52 118
            C 62 130, 78 132, 94 126
          "
          stroke="#ffffff"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.65"
        />

        {/* Engraved geometric GRAV wordmark on glass stem */}
        <text x="162" y="105" textAnchor="middle" fontSize="8" fontWeight="800" fill="#2e255a" fontFamily="'Space Grotesk', sans-serif" letterSpacing="0.14em">
          GRAV
        </text>

        {/* Inverted ash-catcher mouthpiece rim */}
        <line x1="230" y1="95" x2="230" y2="109" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />

        {/* Dimension indicator line */}
        <line x1="42" y1="152" x2="232" y2="152" stroke="#4c3d82" strokeWidth="0.7" strokeDasharray="3 2" />
        <line x1="42" y1="148" x2="42" y2="156" stroke="#4c3d82" strokeWidth="0.7" />
        <line x1="232" y1="148" x2="232" y2="156" stroke="#4c3d82" strokeWidth="0.7" />
        <text x="137" y="162" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#372b66" letterSpacing="0.08em">
          4.0 INCH LENGTH · BOROSILICATE GLASS
        </text>
      </g>

      {/* Caption badge */}
      <rect x="35" y="180" width="210" height="14" rx="7" fill="#231b46" fillOpacity="0.75" />
      <text x="140" y="190" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#ded7f7" letterSpacing="0.12em">
        ILLUSTRATIVE SILHOUETTE · 4&quot; GLASS SPOON PIPE
      </text>
    </svg>
  );
}

// ── 5. gl-105: Xikar Xi2 Double Guillotine Cigar Cutter (Teardrop Silhouette) ──
function XikarCutterSilhouette() {
  return (
    <svg viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="art-svg">
      <defs>
        <linearGradient id="xik-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f3f4f2" />
          <stop offset="55%" stopColor="#d5d9d4" />
          <stop offset="100%" stopColor="#a7aea4" />
        </linearGradient>
        <linearGradient id="cutter-body" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3d4044" />
          <stop offset="50%" stopColor="#25272a" />
          <stop offset="100%" stopColor="#18191b" />
        </linearGradient>
        <linearGradient id="blade-steel" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#b4b9be" />
          <stop offset="50%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#8d949b" />
        </linearGradient>
        <filter id="shadow-xik" x="-10%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="7" stdDeviation="6" floodColor="#1a1c1d" floodOpacity="0.3" />
        </filter>
      </defs>

      <rect width="280" height="200" fill="url(#xik-bg)" />

      <g filter="url(#shadow-xik)">
        {/* Left and right spring-release trigger wings */}
        <path d="M78 86 C74 94, 74 104, 78 112 L92 106 L92 92 Z" fill="#4d5156" stroke="#1f2124" strokeWidth="1" />
        <path d="M202 86 C206 94, 206 104, 202 112 L188 106 L188 92 Z" fill="#4d5156" stroke="#1f2124" strokeWidth="1" />
        {/* Trigger grip serrations */}
        <line x1="77" y1="94" x2="83" y2="94" stroke="#1a1b1d" strokeWidth="1" />
        <line x1="77" y1="104" x2="83" y2="104" stroke="#1a1b1d" strokeWidth="1" />
        <line x1="197" y1="94" x2="203" y2="94" stroke="#1a1b1d" strokeWidth="1" />
        <line x1="197" y1="104" x2="203" y2="104" stroke="#1a1b1d" strokeWidth="1" />

        {/* Iconic teardrop ergonomic body */}
        <path
          d="
            M 140 24
            C 165 24, 188 64, 188 112
            C 188 144, 168 168, 140 168
            C 112 168, 92 144, 92 112
            C 92 64, 115 24, 140 24
            Z
          "
          fill="url(#cutter-body)"
          stroke="#4f5358"
          strokeWidth="1.5"
        />

        {/* Central circular cutting aperture (ring gauge up to 60) */}
        <circle cx="140" cy="106" r="34" fill="#0f1012" stroke="#6b7076" strokeWidth="1.2" />

        {/* Opposing stainless steel double guillotine blades inside aperture */}
        {/* Left blade */}
        <path
          d="
            M 112 84
            C 126 94, 126 118, 112 128
            L 136 128
            C 142 118, 142 94, 136 84
            Z
          "
          fill="url(#blade-steel)"
          stroke="#7f868c"
          strokeWidth="0.8"
        />
        {/* Right blade */}
        <path
          d="
            M 168 84
            C 154 94, 154 118, 168 128
            L 144 128
            C 138 118, 138 94, 144 84
            Z
          "
          fill="url(#blade-steel)"
          stroke="#7f868c"
          strokeWidth="0.8"
        />
        {/* Blade contact cut-line */}
        <line x1="140" y1="84" x2="140" y2="128" stroke="#33373a" strokeWidth="1" />

        {/* Apex pivot screw */}
        <circle cx="140" cy="38" r="4.5" fill="#a4aaaf" stroke="#484d52" strokeWidth="0.8" />
        <line x1="137.5" y1="38" x2="142.5" y2="38" stroke="#2a2d30" strokeWidth="0.8" />

        {/* Laser-etched typography */}
        <text x="140" y="58" textAnchor="middle" fontSize="8" fontWeight="800" fill="#c3c8cc" fontFamily="'Space Grotesk', sans-serif" letterSpacing="0.14em">
          XIKAR
        </text>
        <text x="140" y="68" textAnchor="middle" fontSize="6" fontWeight="700" fill="#888f94" letterSpacing="0.08em">
          Xi2 · CUTTER
        </text>
        <text x="140" y="154" textAnchor="middle" fontSize="5.5" fontWeight="600" fill="#9da3a8" letterSpacing="0.06em">
          UP TO 60 RING GAUGE
        </text>
      </g>

      {/* Caption badge */}
      <rect x="35" y="180" width="210" height="14" rx="7" fill="#141517" fillOpacity="0.75" />
      <text x="140" y="190" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#e0e4e8" letterSpacing="0.12em">
        ILLUSTRATIVE SILHOUETTE · DOUBLE GUILLOTINE
      </text>
    </svg>
  );
}

// ── 6. gl-106: Clipper Lighter (Fallback if image errors) ─────────────────────
function ClipperLighterSilhouette() {
  return (
    <svg viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="art-svg">
      <defs>
        <linearGradient id="clip-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff8df" />
          <stop offset="55%" stopColor="#f7dd9d" />
          <stop offset="100%" stopColor="#d8ab48" />
        </linearGradient>
      </defs>
      <rect width="280" height="200" fill="url(#clip-bg)" />
      <rect x="120" y="50" width="40" height="110" rx="10" fill="#2c2a26" stroke="#171614" strokeWidth="1.2" />
      <rect x="125" y="28" width="30" height="26" rx="4" fill="#8b9095" stroke="#4a4d50" strokeWidth="1" />
      <circle cx="140" cy="38" r="8" fill="#585c60" />
      <text x="140" y="105" textAnchor="middle" fontSize="8" fontWeight="800" fill="#f4d46f" letterSpacing="0.1em">CLIPPER</text>
      <text x="140" y="190" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#3d2c0d" letterSpacing="0.1em">ILLUSTRATIVE LIGHTER SILHOUETTE</text>
    </svg>
  );
}

// ── 7. gl-107: Vuse Alto Power Unit + Golden Tobacco Pods (5% Nicotine) ──────
function VuseAltoSilhouette() {
  return (
    <svg viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="art-svg">
      <defs>
        <linearGradient id="vuse-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ebf8f5" />
          <stop offset="55%" stopColor="#c5ebe3" />
          <stop offset="100%" stopColor="#8cc9bd" />
        </linearGradient>
        <linearGradient id="vuse-pen" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#41484f" />
          <stop offset="50%" stopColor="#222629" />
          <stop offset="100%" stopColor="#141719" />
        </linearGradient>
        <linearGradient id="pod-liquid" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#f3be53" />
          <stop offset="60%" stopColor="#dca034" />
          <stop offset="100%" stopColor="#b47b1e" />
        </linearGradient>
        <filter id="shadow-vuse" x="-10%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="7" stdDeviation="6" floodColor="#1e3d37" floodOpacity="0.25" />
        </filter>
      </defs>

      <rect width="280" height="200" fill="url(#vuse-bg)" />

      <g filter="url(#shadow-vuse)">
        {/* Companion Pod blister packaging outline in background */}
        <rect x="156" y="32" width="68" height="136" rx="6" fill="#ffffff" opacity="0.88" stroke="#8cb8af" strokeWidth="1" />
        <rect x="162" y="38" width="56" height="20" rx="3" fill="#2d685c" />
        <text x="190" y="50" textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#ffffff" letterSpacing="0.06em">2 PODS</text>
        <text x="190" y="74" textAnchor="middle" fontSize="7" fontWeight="800" fill="#233531" letterSpacing="0.04em">GOLDEN</text>
        <text x="190" y="84" textAnchor="middle" fontSize="7" fontWeight="800" fill="#233531" letterSpacing="0.04em">TOBACCO</text>
        <rect x="172" y="94" width="36" height="14" rx="3" fill="#caa13c" />
        <text x="190" y="103.5" textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#ffffff">5% NIC</text>
        <text x="190" y="148" textAnchor="middle" fontSize="5" fontWeight="600" fill="#4d6f67" letterSpacing="0.04em">PMTA AUTHORIZED</text>

        {/* Battery Power Unit (Ergonomic slim vape pen) */}
        <rect x="74" y="44" width="36" height="126" rx="14" fill="url(#vuse-pen)" stroke="#454c52" strokeWidth="1.2" />

        {/* LED indicator halo ring near bottom */}
        <circle cx="92" cy="142" r="4.5" fill="#22bf9e" stroke="#127e67" strokeWidth="1" />
        <circle cx="92" cy="142" r="2" fill="#ffffff" />

        {/* Brand engraving on battery unit */}
        <text x="92" y="98" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#cdd3d8" letterSpacing="0.1em">
          VUSE
        </text>
        <text x="92" y="108" textAnchor="middle" fontSize="5.5" fontWeight="700" fill="#7d868e" letterSpacing="0.08em">
          ALTO
        </text>

        {/* Pre-filled magnetic Pod cartridge docked on top / beside */}
        {/* Mouthpiece */}
        <path d="M78 44 C78 28, 84 22, 92 22 C100 22, 106 28, 106 44 Z" fill="#181a1c" stroke="#33383d" strokeWidth="1" />
        {/* Liquid chamber window with Golden Tobacco liquid */}
        <rect x="80" y="40" width="24" height="12" rx="2" fill="url(#pod-liquid)" stroke="#8d6824" strokeWidth="0.8" />
        {/* Internal atomizer core line */}
        <line x1="92" y1="34" x2="92" y2="52" stroke="#4d3b19" strokeWidth="1" />
      </g>

      {/* Caption badge */}
      <rect x="35" y="180" width="210" height="14" rx="7" fill="#15332c" fillOpacity="0.75" />
      <text x="140" y="190" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#cceed8" letterSpacing="0.12em">
        ILLUSTRATIVE SILHOUETTE · POWER UNIT &amp; PODS
      </text>
    </svg>
  );
}

// ── 8. gl-108: ZYN Nicotine Pouch (Fallback if image errors) ──────────────────
function ZynPouchSilhouette() {
  return (
    <svg viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="art-svg">
      <defs>
        <linearGradient id="zyn-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e3f6f8" />
          <stop offset="55%" stopColor="#b6e3e7" />
          <stop offset="100%" stopColor="#70bcc3" />
        </linearGradient>
      </defs>
      <rect width="280" height="200" fill="url(#zyn-bg)" />
      <circle cx="140" cy="95" r="55" fill="#f8fbfb" stroke="#007a87" strokeWidth="2" />
      <circle cx="140" cy="95" r="48" fill="none" stroke="#68b9c2" strokeWidth="1" strokeDasharray="3 3" />
      <text x="140" y="92" textAnchor="middle" fontSize="20" fontWeight="900" fill="#00636f" letterSpacing="0.1em">ZYN</text>
      <text x="140" y="106" textAnchor="middle" fontSize="8" fontWeight="800" fill="#007a87" letterSpacing="0.1em">COOL MINT · 6mg</text>
      <text x="140" y="190" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#0f4449" letterSpacing="0.1em">ILLUSTRATIVE CAN SILHOUETTE</text>
    </svg>
  );
}

// ── 9. gl-109: RAW Black Classic 1¼ Rolling Papers (Double-Pressed Booklet) ───
function RawBlack114Silhouette() {
  return (
    <svg viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="art-svg">
      <defs>
        <linearGradient id="rawblk-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ededed" />
          <stop offset="55%" stopColor="#d2d2d2" />
          <stop offset="100%" stopColor="#a3a3a3" />
        </linearGradient>
        <linearGradient id="rawblk-booklet" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2c2d30" />
          <stop offset="50%" stopColor="#1a1b1d" />
          <stop offset="100%" stopColor="#0e0f10" />
        </linearGradient>
        <filter id="shadow-rawblk" x="-10%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="7" stdDeviation="6" floodColor="#1a1a1a" floodOpacity="0.3" />
        </filter>
      </defs>

      <rect width="280" height="200" fill="url(#rawblk-bg)" />

      <g filter="url(#shadow-rawblk)">
        {/* Peeking ultra-thin translucent paper leaf */}
        <rect x="62" y="128" width="156" height="14" rx="2" fill="#fafafa" stroke="#d5d5d5" strokeWidth="0.8" opacity="0.95" />
        <line x1="70" y1="134" x2="210" y2="134" stroke="#c0c0c0" strokeWidth="0.5" strokeDasharray="3 3" opacity="0.7" />

        {/* 1¼ Booklet shape (more compact square than King Size) */}
        <rect x="56" y="44" width="168" height="90" rx="4" fill="url(#rawblk-booklet)" stroke="#3e4044" strokeWidth="1.2" />

        {/* Top fold line with gold foil accent band */}
        <line x1="56" y1="74" x2="224" y2="74" stroke="#caa246" strokeWidth="1.5" />

        {/* Interlocking slot notch */}
        <path d="M130 74 Q140 82 150 74" stroke="#caa246" strokeWidth="1.2" fill="none" />

        {/* RAW stylized logo in crimson with gold trim */}
        <text x="140" y="68" textAnchor="middle" fontSize="16" fontWeight="900" fill="#c02619" fontFamily="'Space Grotesk', sans-serif" letterSpacing="0.1em">
          RAW
        </text>

        {/* Gold lettering for RAW Black series */}
        <text x="140" y="93" textAnchor="middle" fontSize="10" fontWeight="900" fill="#caa246" fontFamily="'Space Grotesk', sans-serif" letterSpacing="0.16em">
          BLACK
        </text>
        <text x="140" y="106" textAnchor="middle" fontSize="7" fontWeight="700" fill="#eaeaea" letterSpacing="0.08em">
          1¼ SIZE · 50 LEAVES
        </text>
        <text x="140" y="117" textAnchor="middle" fontSize="5.5" fontWeight="600" fill="#9da3a8" letterSpacing="0.04em">
          EXTRA FINE · DOUBLE PRESSED
        </text>
      </g>

      {/* Caption badge */}
      <rect x="35" y="180" width="210" height="14" rx="7" fill="#141416" fillOpacity="0.75" />
      <text x="140" y="190" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#eaeaea" letterSpacing="0.12em">
        ILLUSTRATIVE SILHOUETTE · 1¼ BOOKLET
      </text>
    </svg>
  );
}

// ── 10. gl-110: Boveda 62% RH 8g (10-Pack Humidity Sachet & Stack) ───────────
function Boveda62Silhouette() {
  return (
    <svg viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="art-svg">
      <defs>
        <linearGradient id="bov62-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#edf7ed" />
          <stop offset="55%" stopColor="#cae3c9" />
          <stop offset="100%" stopColor="#96be95" />
        </linearGradient>
        <linearGradient id="sachet-herbal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#edf2ea" />
          <stop offset="50%" stopColor="#d4ded0" />
          <stop offset="100%" stopColor="#b6c2b1" />
        </linearGradient>
        <filter id="shadow-bov62" x="-10%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="7" stdDeviation="6" floodColor="#274226" floodOpacity="0.25" />
        </filter>
      </defs>

      <rect width="280" height="200" fill="url(#bov62-bg)" />

      <g filter="url(#shadow-bov62)">
        {/* Multipack stepped outlines to represent 10-pack stack */}
        <rect x="74" y="24" width="124" height="122" rx="4" fill="#a4baa2" opacity="0.4" stroke="#7e967b" strokeWidth="0.8" />
        <rect x="79" y="29" width="124" height="122" rx="4" fill="#b4c8b2" opacity="0.6" stroke="#89a686" strokeWidth="0.8" />

        {/* Front 8g compact square sachet */}
        <rect x="84" y="34" width="124" height="124" rx="4" fill="url(#sachet-herbal)" stroke="#7d8f7b" strokeWidth="1.2" />

        {/* Crimped sealed margin around all 4 edges */}
        <rect x="90" y="40" width="112" height="112" rx="2" fill="none" stroke="#8b9e89" strokeWidth="0.8" strokeDasharray="3 2" />

        {/* 10-pack badge tag */}
        <rect x="156" y="42" width="44" height="12" rx="3" fill="#2d522c" />
        <text x="178" y="50.5" textAnchor="middle" fontSize="5.5" fontWeight="700" fill="#ffffff" letterSpacing="0.06em">10-PACK</text>

        {/* Brand typography */}
        <text x="146" y="60" textAnchor="middle" fontSize="9" fontWeight="800" fill="#233a22" fontFamily="'Space Grotesk', sans-serif" letterSpacing="0.12em">
          BOVEDA
        </text>

        {/* Prominent circular hygrometer / RH seal */}
        <circle cx="146" cy="94" r="23" fill="#294628" stroke="#486e46" strokeWidth="1.5" />
        <circle cx="146" cy="94" r="20" fill="none" stroke="#a0c29f" strokeWidth="0.8" opacity="0.6" />
        <text x="146" y="98" textAnchor="middle" fontSize="15" fontWeight="900" fill="#f0f7f0" fontFamily="'Space Grotesk', sans-serif">
          62%
        </text>
        <text x="146" y="106.5" textAnchor="middle" fontSize="5" fontWeight="700" fill="#c3dec2" letterSpacing="0.08em">
          RH · 2-WAY
        </text>

        {/* Sachet footer typography */}
        <text x="146" y="130" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#223921" letterSpacing="0.08em">
          8 GRAMS · HERBAL STORAGE
        </text>
        <text x="146" y="139" textAnchor="middle" fontSize="5" fontWeight="500" fill="#4d674c">
          PROTECTS UP TO 1 OZ
        </text>
      </g>

      {/* Caption badge */}
      <rect x="35" y="180" width="210" height="14" rx="7" fill="#1b361a" fillOpacity="0.75" />
      <text x="140" y="190" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#dceddc" letterSpacing="0.12em">
        ILLUSTRATIVE SILHOUETTE · 8g SACHET 10-PACK
      </text>
    </svg>
  );
}

// ── Default Silhouette for generic/sample products (gl-111 – gl-116) ──────────
function DefaultSilhouette({ product }: { product: Product }) {
  const swatches: Record<string, [string, string, string]> = {
    tobacco: ['#e2ff72', '#86c83d', '#285d45'],
    papers: ['#fff2a6', '#ffb45d', '#f16d53'],
    case: ['#c4f5ee', '#38bdb4', '#245a60'],
    glass: ['#d6caff', '#9276ef', '#483d85'],
    kit: ['#e2ff72', '#7bd8b4', '#237b72'],
    pouch: ['#ffd4be', '#ff8b75', '#a83d55'],
    lighter: ['#fff08c', '#ffb13c', '#e46b32'],
    gift: ['#e7ddff', '#b6a0ff', '#5c4da6'],
  };
  const colors = swatches[product.image] || swatches.gift;

  return (
    <svg viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="art-svg">
      <defs>
        <linearGradient id={`def-bg-${product.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={colors[0]} />
          <stop offset="55%" stopColor={colors[1]} />
          <stop offset="100%" stopColor={colors[2]} />
        </linearGradient>
      </defs>
      <rect width="280" height="200" fill={`url(#def-bg-${product.id})`} />
      <circle cx="140" cy="100" r="55" fill="#ffffff" opacity="0.3" filter="blur(16px)" />
      <rect x="95" y="45" width="90" height="100" rx="12" fill="#ffffff" fillOpacity="0.85" stroke="#ffffff" strokeWidth="1.5" />
      <text x="140" y="98" textAnchor="middle" fontSize="20" fontWeight="900" fill="#202124" fontFamily="'Space Grotesk', sans-serif">
        {product.verified ? product.brand.substring(0, 2).toUpperCase() : 'GL'}
      </text>
      <text x="140" y="116" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#4a504c" letterSpacing="0.1em">
        {product.category.toUpperCase()}
      </text>
      <rect x="35" y="180" width="210" height="14" rx="7" fill="#202124" fillOpacity="0.7" />
      <text x="140" y="190" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="#ffffff" letterSpacing="0.12em">
        GOLDEN LEAF · SAMPLE LISTING
      </text>
    </svg>
  );
}
