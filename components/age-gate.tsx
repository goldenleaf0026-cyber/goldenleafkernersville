'use client';

import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { ShieldCheck, LockKeyhole, CalendarDays } from 'lucide-react';
import WelcomeVideoPopup from './welcome-video-popup';

type GateState = 'checking' | 'required' | 'verified' | 'denied';

function calculateAge(dateValue: string) {
  const dob = new Date(`${dateValue}T00:00:00`);
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const birthdayHasNotPassed = today.getMonth() < dob.getMonth() ||
    (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate());
  if (birthdayHasNotPassed) age--;
  return age;
}

const DESTINATION_KEY = 'gl-age-destination-v1';

function safeDestination(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null;
  try {
    const parsed = new URL(value, window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export default function AgeGate({
  children,
  isVerifiedInitially = false,
}: {
  children: React.ReactNode;
  isVerifiedInitially?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState<GateState>(() => (isVerifiedInitially ? 'verified' : 'required'));
  const [dob, setDob] = useState('');
  const [error, setError] = useState('');
  const [maxDate, setMaxDate] = useState('');

  useEffect(() => {
    const today = new Date();
    setMaxDate(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`);
  }, []);

  // Only the current session cookie counts; old persistent verification is ignored.
  useEffect(() => {
    const verified = document.cookie.split(';').some(part => part.trim() === 'gl-age-verified-v2=yes');
    if (verified) setState(previous => previous === 'denied' ? previous : 'verified');
  }, []);

  useEffect(() => {
    if (state !== 'required' || pathname?.startsWith('/admin')) return;
    try {
      window.sessionStorage.setItem(
        DESTINATION_KEY,
        `${window.location.pathname}${window.location.search}${window.location.hash}`
      );
    } catch {}
  }, [state, pathname]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!dob) {
      setError('Enter your date of birth to continue.');
      return;
    }
    const parsed = new Date(`${dob}T00:00:00`);
    if (Number.isNaN(parsed.getTime()) || dob > maxDate) {
      setError('Enter a valid date of birth.');
      return;
    }
    if (calculateAge(dob) < 21) {
      setState('denied');
      return;
    }
    try {
      document.cookie = 'gl-age-verified-v2=yes; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
      document.cookie = 'gl-age-verified-v1=; Path=/; Max-Age=0';
      window.localStorage.removeItem('gl-age-verified-v1');
    } catch {}
    let destination: string | null = null;
    try {
      destination = safeDestination(window.sessionStorage.getItem(DESTINATION_KEY));
      window.sessionStorage.removeItem(DESTINATION_KEY);
    } catch {}
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    setState('verified');
    if (destination && destination !== current) router.replace(destination);
  }

  if (pathname?.startsWith('/admin')) {
    return <>{children}</>;
  }

  if (state === 'verified') {
    return <>{children}<WelcomeVideoPopup /></>;
  }

  return <div className="age-gate-screen" role="dialog" aria-modal="true" aria-labelledby="age-gate-title">
    <div className="age-gate-card">
      <div className="age-gate-brand"><Image src="/golden-leaf-logo.png" alt="Golden Leaf Tobacco & Vape" width={320} height={154} priority /></div>
      <div className="age-gate-rule"><span/><ShieldCheck size={17}/><span/></div>
      {state === 'checking' ? <><p className="age-gate-kicker">AGE-RESTRICTED STORE</p><h1 id="age-gate-title">Checking entry</h1><p className="age-gate-copy">Please wait while we check your age-verification status.</p></> : state === 'denied' ? <>
        <div className="age-gate-age-mark">21<span>+</span></div>
        <p className="age-gate-kicker">ENTRY NOT PERMITTED</p>
        <h1 id="age-gate-title">You must be 21 or older.</h1>
        <p className="age-gate-copy">Based on the date entered, you do not meet the minimum age to enter this age-restricted store. Access is blocked.</p>
        <p className="age-gate-legal">Please close this browser tab. Do not attempt to purchase age-restricted products if you are under the legal age.</p>
      </> : <>
        <div className="age-gate-age-mark">21<span>+</span></div>
        <p className="age-gate-kicker">AGE VERIFICATION REQUIRED</p>
        <h1 id="age-gate-title">Welcome to Golden Leaf.</h1>
        <p className="age-gate-copy">You must be at least 21 years old to enter this website. Please confirm your date of birth to continue.</p>
        <form className="age-gate-form" onSubmit={submit}>
          <label htmlFor="age-gate-dob"><CalendarDays size={16}/> Date of birth</label>
          <input id="age-gate-dob" type="date" value={dob} max={maxDate} onChange={e => { setDob(e.target.value); setError(''); }} required autoComplete="bday" />
          {error && <p className="age-gate-error" role="alert">{error}</p>}
          <button type="submit" className="age-gate-enter"><LockKeyhole size={16}/> Verify age & enter</button>
        </form>
        <p className="age-gate-legal">Your date of birth is checked in this browser and is not saved by this age gate. Your confirmation is remembered for this browser session. Continuing does not complete formal identity verification or authorize a purchase.</p>
      </>}
      <div className="age-gate-footer">21+ ONLY <i/> PLEASE ENJOY RESPONSIBLY</div>
    </div>
  </div>;
}
