export interface RoleDefinition {
  id: string;
  name: string;
  color: string;
  ribbonTop: string;
  ribbonMid: string;
  ribbonBottom: string;
  glowColor: string;
  iconSrc?: string;
  sparklesSrc?: string;
  iconAlt?: string;
  iconFramed?: boolean;
}

// Exact official role colors sampled directly from the 8 attached role screenshots.
export const OPTIMUM_ROLES: RoleDefinition[] = [
  {
    id: 'optimum-team',
    name: 'Optimum Team',
    color: '#a9c9ff',
    ribbonTop: '#243a62',
    ribbonMid: '#182846',
    ribbonBottom: '#0e192f',
    glowColor: 'rgba(169, 201, 255, 0.55)',
    iconSrc: '/assets/roles/optimum-team.png',
    iconAlt: 'Optimum Team badge',
    iconFramed: true,
  },
  {
    id: 'mod',
    name: 'MOD',
    color: '#3498db',
    ribbonTop: '#164d75',
    ribbonMid: '#0f3654',
    ribbonBottom: '#092236',
    glowColor: 'rgba(52, 152, 219, 0.55)',
  },
  {
    id: 'mumbassador',
    name: 'Mumbassador',
    color: '#e6aeae',
    ribbonTop: '#6b3a44',
    ribbonMid: '#4c262e',
    ribbonBottom: '#2d151a',
    glowColor: 'rgba(230, 174, 174, 0.55)',
    iconSrc: '/assets/roles/mumbassador.png',
    iconAlt: 'Mumbassador mascot icon',
  },
  {
    id: 'optimized',
    name: 'Optimized',
    color: '#9b8666',
    ribbonTop: '#564733',
    ribbonMid: '#3d3223',
    ribbonBottom: '#261f15',
    glowColor: 'rgba(155, 134, 102, 0.55)',
    iconSrc: '/assets/roles/optimized.png',
    iconAlt: 'Optimized mascot icon',
  },
  {
    id: 'chronicler',
    name: 'Chronicler',
    color: '#749472',
    ribbonTop: '#314930',
    ribbonMid: '#233522',
    ribbonBottom: '#162215',
    glowColor: 'rgba(116, 148, 114, 0.55)',
  },
  {
    id: 'refined',
    name: 'Refined',
    color: '#907575',
    ribbonTop: '#543b3c',
    ribbonMid: '#3c292a',
    ribbonBottom: '#251819',
    glowColor: 'rgba(144, 117, 117, 0.55)',
    iconSrc: '/assets/roles/refined.png',
    iconAlt: 'Refined fire mascot icon',
  },
  {
    id: 'observer',
    name: 'Observer',
    color: '#826bc2',
    ribbonTop: '#4c2b7b',
    ribbonMid: '#341c58',
    ribbonBottom: '#20103a',
    glowColor: 'rgba(130, 107, 194, 0.6)',
  },
  {
    id: 'real-og',
    name: 'Real OG',
    color: '#d4843d',
    ribbonTop: '#6b3b15',
    ribbonMid: '#4c280d',
    ribbonBottom: '#301807',
    glowColor: 'rgba(212, 132, 61, 0.6)',
    sparklesSrc: '/assets/roles/real-og-sparkles.png',
    iconSrc: '/assets/roles/real-og-mascot.png',
    iconAlt: 'Real OG mascot icon',
  },
];

export const DEFAULT_ROLE_ID = 'observer';
