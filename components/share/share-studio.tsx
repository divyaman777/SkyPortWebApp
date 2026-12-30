'use client';

/** Turns what somebody has seen into a picture or a video for a story or a post, and sends it on its way. */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Download, Instagram, Share2, X } from 'lucide-react';
import { trackCreation } from '@/lib/analytics';
import { copyText } from '@/lib/copy-text';
import { SHEETS, type ShareFormat } from '@/lib/share/formats';
import { deviceOf, instagramAddress, instagramSteps } from '@/lib/share/instagram';
import { canSendFile, networksFor, saveFile, sendFile } from '@/lib/share/send';
import type { Feature } from '@/lib/share-params';
import { useCreation, type CreationState, type Film, type Medium, type Paint } from './use-creation';

interface Choice<T extends string> { value: T; name: string; hint: string }

const FORMATS: Choice<ShareFormat>[] = [{ value: 'story', name: 'Story', hint: 'Full screen, 9:16' }, { value: 'post', name: 'Post', hint: 'For the feed, 4:5' }];

function Choices<T extends string>({ label, choices, value, onChange }: { label: string; choices: Choice<T>[]; value: T; onChange: (value: T) => void }) {
  return (
    <fieldset className="studio-choices">
      <legend className="sr-only">{label}</legend>
      {choices.map(choice => (
        <label key={choice.value} data-checked={choice.value === value}>
          <input type="radio" name={label} checked={choice.value === value} onChange={() => onChange(choice.value)} />
          <strong>{choice.name}</strong>
          <span>{choice.hint}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Preview({ state, medium, format, canvas }: { state: CreationState; medium: Medium; format: ShareFormat; canvas: React.RefObject<HTMLCanvasElement | null> }) {
  const { width, height } = SHEETS[format];
  const isFilming = state.status === 'working' && medium === 'video';
  return (
    <div className="studio-preview" style={{ aspectRatio: `${width} / ${height}` }} data-format={format}>
      {state.status === 'ready' && (medium === 'picture'
        // eslint-disable-next-line @next/next/no-img-element -- made in the browser, there is nothing to optimise
        ? <img src={state.creation.url} alt="Your picture, as it will be shared" />
        : <video src={state.creation.url} autoPlay loop muted playsInline controls aria-label="Your video, as it will be shared" />)}
      <canvas ref={canvas} width={width / 3} height={height / 3} hidden={!isFilming} aria-hidden />
      {state.status === 'working' && !isFilming && <p role="status">Developing your picture…</p>}
    </div>
  );
}

/** For devices that cannot hand the file to Instagram themselves. */
function InstagramSteps({ medium, format }: { medium: Medium; format: ShareFormat }) {
  const box = useRef<HTMLDivElement>(null);
  const device = deviceOf(navigator);
  useEffect(() => { box.current?.scrollIntoView({ block: 'nearest' }); }, []);
  return (
    <div ref={box} className="studio-steps" role="status">
      <ol>{instagramSteps(device, medium, format).map(step => <li key={step}>{step}</li>)}</ol>
      <a href={instagramAddress(device, format)} target="_blank" rel="noopener noreferrer"><Instagram aria-hidden /> Open Instagram</a>
    </div>
  );
}

const COPIED_MS = 2500;

export interface ShareStudioProps {
  kind: Exclude<Feature, 'point'>;
  heading: string;
  /** Choices of its own, such as the city. */
  children: (medium: Medium) => ReactNode;
  paint: Paint;
  /** Null when this one has nothing that moves. */
  film: Film | null;
  filmSeconds: number;
  fileName: string;
  /** Goes with the link on networks that take no files. */
  message: string;
  link: string;
  onClose: () => void;
}

export function ShareStudio({ kind, heading: title, children, paint, film, filmSeconds, fileName, message, link, onClose }: ShareStudioProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState<ShareFormat>('story');
  const [wanted, setMedium] = useState<Medium>('picture');
  const medium = film ? wanted : 'picture';
  const [isCopied, setIsCopied] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** Which file the steps for Instagram are about. */
  const [guided, setGuided] = useState<File | null>(null);
  const state = useCreation({
    paint, film, medium, format, fileName,
    onPicture: picture => {
      const { current } = canvas;
      current?.getContext('2d')!.drawImage(picture, 0, 0, current.width, current.height);
    },
  });

  useEffect(() => {
    dialog.current?.showModal();
    heading.current?.focus(); // or the first button would wear a frame
  }, []);
  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const creation = state.status === 'ready' ? state.creation : null;
  const sends = creation !== null && canSendFile(creation.file);
  const isFilming = state.status === 'working' && medium === 'video';
  const percent = state.status === 'working' ? Math.round(state.progress * 100) : 100;

  const share = async () => {
    if (!creation) return;
    setProblem(null);
    const outcome = await sendFile(creation.file);
    trackCreation(kind, medium, outcome);
    if (outcome === 'failed') setProblem('Your phone did not take the file. Save it, then add it in the app you like.');
  };
  const save = () => {
    if (!creation) return;
    saveFile(creation.file, creation.url);
    trackCreation(kind, medium, 'saved');
  };
  const toInstagram = async () => {
    if (!creation) return;
    setProblem(null);
    void copyText(link); // not awaited: the share menu only opens straight after the tap
    const outcome = sends ? await sendFile(creation.file) : 'failed';
    trackCreation(kind, medium, sends ? `instagram_${outcome}` : 'instagram_steps');
    if (outcome !== 'failed') return;
    // A picture is saved by holding a finger on it there, and a second copy in Files would only confuse
    if (medium === 'video' || deviceOf(navigator) !== 'apple') saveFile(creation.file, creation.url);
    setGuided(creation.file);
  };
  const copyLink = async () => {
    trackCreation(kind, medium, 'link');
    if (await copyText(link)) setIsCopied(true);
    else setProblem(`Copy this link: ${link}`);
  };

  const media: Choice<Medium>[] = [{ value: 'picture', name: 'Picture', hint: 'Ready at once' }, { value: 'video', name: 'Video', hint: `${Math.round(filmSeconds)} s, with music` }];
  return (
    <dialog ref={dialog} className="studio" aria-labelledby="studio-heading" onCancel={e => { e.preventDefault(); onClose(); }} onKeyDown={e => e.stopPropagation()}>
      <Preview state={state} medium={medium} format={format} canvas={canvas} />
      <div className="studio-panel">
        <h2 id="studio-heading" ref={heading} tabIndex={-1}>{title}</h2>
        {film && <Choices label="Picture or video" choices={media} value={medium} onChange={setMedium} />}
        <Choices label="Story or post" choices={FORMATS} value={format} onChange={setFormat} />
        {children(medium)}

        {isFilming && (
          <div className="studio-progress">
            <div role="progressbar" aria-label="Making your video" aria-valuenow={percent}><div style={{ transform: `scaleX(${state.progress})` }} /></div>
            <p>It is made on your device, so keep this page open.</p>
          </div>
        )}
        {state.status === 'failed' && <p className="studio-problem" role="alert">That did not work. <button onClick={state.retry}>Try again</button></p>}
        {state.status === 'unsupported' && <p className="studio-problem" role="alert">This browser cannot make videos. The picture works everywhere, and a newer browser can do both.</p>}

        <div className="studio-actions">
          {isFilming ? <button disabled>{`Making your video: ${percent}%`}</button> : (
            <>
              <button className="studio-main" onClick={toInstagram} disabled={!creation}><Instagram aria-hidden /> Instagram</button>
              {sends && <button onClick={share}><Share2 aria-hidden /> More</button>}
              <button onClick={save} disabled={!creation}><Download aria-hidden /> Save</button>
            </>
          )}
        </div>
        {creation && guided === creation.file && <InstagramSteps medium={medium} format={format} />}
        {problem && <p className="studio-problem" role="alert">{problem}</p>}

        <div className="studio-links">
          <p>{sends ? 'Pick Instagram in the list that opens. The link is copied for you: add it as a Link sticker, so that friends can open it.' : 'Or send the link:'}</p>
          {sends && deviceOf(navigator) === 'apple' && <p>To keep it in Photos, tap More, then Save {medium === 'picture' ? 'Image' : 'Video'}.</p>}
          <button onClick={copyLink}>{isCopied ? <><Check aria-hidden /> <span role="status">Link copied</span></> : 'Copy link'}</button>
          {!sends && networksFor(message, link).map(({ name, href }) => (
            <a key={name} href={href} target="_blank" rel="noopener noreferrer" onClick={() => trackCreation(kind, medium, name.toLowerCase())}>{name}</a>
          ))}
        </div>
      </div>
      <button className="studio-close" onClick={onClose} aria-label="Close"><X aria-hidden /></button>
    </dialog>
  );
}
