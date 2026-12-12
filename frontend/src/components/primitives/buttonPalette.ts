export interface ButtonPalette {
  background: string;
  backgroundHover: string;
  border: string;
  label: string;
}

export const BUTTON_PALETTE: Record<'primary' | 'secondary' | 'ghost' | 'danger', ButtonPalette> =
  {
    primary: {
      background: '#7b3237',
      backgroundHover: '#5a2428',
      border: '#7b3237',
      label: '#f6f2e6',
    },
    secondary: {
      background: '#faf7ee',
      backgroundHover: '#e6e1d2',
      border: '#b9b2a3',
      label: '#221b17',
    },
    ghost: {
      background: 'transparent',
      backgroundHover: '#d9d4c7',
      border: 'transparent',
      label: '#5b5049',
    },
    danger: {
      background: '#a03a34',
      backgroundHover: '#8d2f2a',
      border: '#a03a34',
      label: '#f6f2e6',
    },
  };
