import { KARANAMS, YOGAMS } from './constants';
import type { TamilEntity, YogamEntity } from './constants';

const YOGAM_SPAN = 360 / 27;
const KARANAM_SPAN = 6;

export function getKaranam(moonMinusSunDegrees: number): TamilEntity {
  const remainder = moonMinusSunDegrees % 360;
  const elongation = remainder < 0 ? remainder + 360 : remainder;
  return KARANAMS[Math.floor(elongation / KARANAM_SPAN)];
}

export function getYogam(sunNirayana: number, moonNirayana: number): YogamEntity {
  const remainder = (sunNirayana + moonNirayana) % 360;
  const sum = remainder < 0 ? remainder + 360 : remainder;
  return YOGAMS[Math.floor(sum / YOGAM_SPAN)];
}
