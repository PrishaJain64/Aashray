/*
 * HutCanvas - the 3D mud hut. The <canvas> is created inside the effect (not by
 * React) so that every mount gets a fresh WebGL context and cleanup is exact.
 */
import { useEffect, useRef, useState } from 'react';
import { createHut } from '../lib/hut';

export default function HutCanvas({ id, label, highlight = null, touchAction = 'pan-y', failText }) {
  const hostRef = useRef(null);
  const hutRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const cv = document.createElement('canvas');
    cv.className = 'cv';
    if (id) cv.id = id;
    cv.setAttribute('role', 'img');
    hostRef.current.appendChild(cv);

    const hut = createHut(cv, { touchAction });
    if (!hut) {
      cv.remove();
      setFailed(true);
      return undefined;
    }
    hutRef.current = hut;
    return () => {
      hutRef.current = null;
      hut.dispose();
      cv.remove();
    };
  }, [id, touchAction]);

  useEffect(() => {
    const cv = hostRef.current && hostRef.current.firstChild;
    if (cv) cv.setAttribute('aria-label', label || '');
  }, [label, failed]);

  useEffect(() => {
    if (hutRef.current) hutRef.current.hl(highlight);
  }, [highlight]);

  if (failed) return <p className="note">{failText}</p>;
  return <div ref={hostRef} style={{ display: 'contents' }} />;
}
