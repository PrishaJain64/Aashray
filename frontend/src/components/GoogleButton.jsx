/*
 * GoogleButton - "Continue with Google". It only appears when the server has a
 * Google client id AND Google's script loaded; email login works without it.
 */
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';

let scriptPromise = null;
function loadGoogle() {
  if (window.google && window.google.accounts && window.google.accounts.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = resolve;
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error('google script'));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

export default function GoogleButton({ signup, lang, onCredential, dividerText }) {
  const { config } = useAuth();
  const [ready, setReady] = useState(false);
  const boxRef = useRef(null);
  const btnRef = useRef(null);
  const cbRef = useRef(onCredential);
  cbRef.current = onCredential;

  useEffect(() => {
    let alive = true;
    config()
      .then((c) => {
        if (!c || !c.google_client_id) return null;
        return loadGoogle().then(() => {
          window.google.accounts.id.initialize({
            client_id: c.google_client_id,
            callback: (resp) => cbRef.current(resp),
          });
          if (alive) setReady(true);
        });
      })
      .catch(() => {
        /* no Google button; email login still works */
      });
    return () => {
      alive = false;
    };
  }, [config]);

  useEffect(() => {
    if (!ready || !btnRef.current) return;
    btnRef.current.innerHTML = '';
    window.google.accounts.id.renderButton(btnRef.current, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      shape: 'rectangular',
      logo_alignment: 'center',
      text: signup ? 'signup_with' : 'continue_with',
      width: Math.min(400, Math.max(200, (boxRef.current && boxRef.current.clientWidth) || 400)),
      locale: lang,
    });
  }, [ready, signup, lang]);

  if (!ready) return null;
  return (
    <div className="gbox" id="gBox" ref={boxRef}>
      <div id="gBtn" ref={btnRef}></div>
      <div className="divider">
        <span>{dividerText}</span>
      </div>
    </div>
  );
}
