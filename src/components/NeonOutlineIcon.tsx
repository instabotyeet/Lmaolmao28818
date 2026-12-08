import React from 'react';

export interface NeonOutlineIconProps {
  /** Base size classes for the icon layers (e.g. "w-5 h-5" or "w-3.5 h-3.5"). */
  sizeClass?: string;
  /** Render callback receiving exact className and strokeWidth for each concentric neon outline layer. */
  renderIcon: (className: string, strokeWidth: number) => React.ReactNode;
}

/**
 * Zero-bloom, zero-Gaussian-blur glowing neon outline icon.
 * Stacks 3 concentric pure-vector stroke layers and animates ONLY GPU opacity
 * so mobile WebGL viewports stay locked at full FPS with razor-sharp neon outlines.
 */
export const NeonOutlineIcon: React.FC<NeonOutlineIconProps> = React.memo(
  ({ sizeClass = 'w-5 h-5', renderIcon }) => (
    <span className={`relative inline-flex items-center justify-center ${sizeClass} pointer-events-none`}>
      <span className="absolute inset-0 flex items-center justify-center hud-neon-outline-outer" aria-hidden="true">
        {renderIcon(`${sizeClass} block overflow-visible`, 4.0)}
      </span>
      <span className="absolute inset-0 flex items-center justify-center hud-neon-outline-mid" aria-hidden="true">
        {renderIcon(`${sizeClass} block overflow-visible`, 2.4)}
      </span>
      <span className="relative z-10 flex items-center justify-center hud-neon-outline-core">
        {renderIcon(`${sizeClass} block overflow-visible`, 1.35)}
      </span>
    </span>
  )
);
