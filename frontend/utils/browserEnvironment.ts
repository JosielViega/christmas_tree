export type EmbeddedBrowserKind = 'instagram' | 'facebook' | 'android-webview' | 'ios-webview' | null;

export interface BrowserEnvironment {
  embedded: EmbeddedBrowserKind;
  isInstagram: boolean;
  isFacebook: boolean;
  isAndroidWebView: boolean;
  isIosWebView: boolean;
}

export const detectBrowserEnvironment = (userAgent: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): BrowserEnvironment => {
  const ua = userAgent.toLowerCase();
  const isInstagram = /instagram/.test(ua);
  const isFacebook = /fban|fbav|fb_iab/.test(ua);
  const isAndroidWebView = /; wv\)/.test(ua) || (/android/.test(ua) && /version\/\d/.test(ua) && !/chrome|crios/.test(ua));
  const isIosWebView = /iphone|ipad|ipod/.test(ua) && /applewebkit/.test(ua) && !/safari/.test(ua);
  const embedded = isInstagram ? 'instagram' : isFacebook ? 'facebook' : isAndroidWebView ? 'android-webview' : isIosWebView ? 'ios-webview' : null;
  return { embedded, isInstagram, isFacebook, isAndroidWebView, isIosWebView };
};

export const canUseLocalMediaActions = (environment: BrowserEnvironment): boolean => environment.embedded === null;
