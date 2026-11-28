import { Platform } from 'react-native';

export type OrientationTakenOn = 'mobile' | 'web_mobile' | 'web_desktop';

const WEB_MOBILE_MQ = '(max-width: 900px)';

function resolveWebViewportTakenOn(): 'web_mobile' | 'web_desktop' {
  if (typeof window === 'undefined') return 'web_desktop';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const mobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const narrow = window.matchMedia?.(WEB_MOBILE_MQ).matches === true;
  return mobileUa || narrow ? 'web_mobile' : 'web_desktop';
}

/** App native = mobile ; Expo web = viewport / user-agent. */
export function resolveOrientationTakenOn(): OrientationTakenOn {
  if (Platform.OS === 'ios' || Platform.OS === 'android') return 'mobile';
  return resolveWebViewportTakenOn();
}
