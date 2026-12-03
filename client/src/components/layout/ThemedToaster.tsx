import { Toaster } from 'react-hot-toast';
import { useTheme } from '../../providers/ThemeProvider';

export function ThemedToaster() {
  const { accentTheme } = useTheme();

  return (
    <Toaster
      position="top-right"
      containerStyle={{ top: 76 }}
      toastOptions={{
        duration: 3400,
        className: 'cf-toast',
        success: {
          iconTheme: { primary: accentTheme.brandHex, secondary: '#ffffff' }
        },
        error: {
          iconTheme: { primary: '#f43f5e', secondary: '#ffffff' }
        }
      }}
    />
  );
}
