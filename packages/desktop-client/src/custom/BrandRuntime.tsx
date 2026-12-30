import React, { useEffect } from 'react';

import { isValidHexColor } from './analytics';
import { BRAND_CONFIG } from './brand';

export function BrandRuntime() {
  useEffect(() => {
    if (BRAND_CONFIG.appName) {
      document.title = BRAND_CONFIG.appName;
    }
  }, []);

  if (!isValidHexColor(BRAND_CONFIG.accentColor)) {
    return null;
  }

  const accent = BRAND_CONFIG.accentColor!;
  const css = `:root {
  --color-buttonPrimaryBackground: ${accent};
  --color-buttonPrimaryBackgroundHover: ${accent};
  --color-buttonPrimaryBorder: ${accent};
  --color-pageTextLink: ${accent};
  --color-pageTextLinkLight: ${accent};
  --color-sidebarItemAccentSelected: ${accent};
}`;

  return <style id="levi-custom-brand">{css}</style>;
}
