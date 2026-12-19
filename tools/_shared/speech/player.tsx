'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronsLeft, ChevronsRight, Download, Headphones, Pause, Play, Square } from 'lucide-react';
import { Panel, PanelHeader } from '@/components/tools/panel';
import { ErrorBanner } from '@/components/tools/error-banner';
import { Button } from '@/components/ui/button';
import { downloadFile } from '@/lib/download';
import { assets, englishScript, passages } from '@/lib/speech/text';

function installed() {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return [];
  return window.speechSynthesis.getVoices().filter((v) => v.localService === true);
}

function DevicePlayer({ text, voice, speed }: { text: string; voice: SpeechSynthesisVoice; speed: number }) {
  const chunks = passages(text);
  const [index, setIndex] = useState(0);
  const [state, setState] = useState<'ready' | 'playing' | 'paused' | 'finished'>('ready');
  const [error, setError] = useState('');
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const playing = state === 'playing';

  function cancel() {
    if (!active.current) return;
    active.current = null;
    window.speechSynthesis.cancel();
  }
  useEffect(() => cancel, []);

  function read(i: number) {
    cancel();
    setError('');
    const part = chunks[i];
    if (!part) {
      setIndex(0);
      setState('finished');
      return;
    }
    function fail() {
      cancel();
      setState('ready');
      setError('Could not use this local voice. Choose another installed voice or an English WAV voice.');
    }
    const current = installed().find((v) => v.voiceURI === voice.voiceURI && v.lang === voice.lang);
    if (!current) return fail();
    setIndex(i);
    setState('playing');
    const utterance = new SpeechSynthesisUtterance(part);
    active.current = utterance;
    utterance.voice = current;
    utterance.lang = current.lang;
    utterance.rate = speed;
    utterance.onend = () => {
      if (active.current !== utterance) return;
      active.current = null;
      read(i + 1);
    };
    utterance.onerror = () => {
      if (active.current === utterance) fail();
    };
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      fail();
    }
  }

  function seek(i: number) {
    if (playing) read(i);
    else {
      setIndex(i);
      setState('ready');
    }
  }

  return (
    <>
      <div className="rounded-lg bg-muted/50 p-3">
        <p className="text-xs font-medium text-muted-foreground" role="status">
          {state === 'finished'
            ? 'Finished'
            : chunks.length
            ? 'Passage ' + (index + 1) + ' of ' + chunks.length
            : 'Ready for text'}
        </p>
        <p className="mt-2 wrap-anywhere leading-relaxed">
          {chunks[index] ?? 'Your current passage will appear here.'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          className="h-11 grow"
          disabled={!text}
          onClick={() => {
            if (!playing) return read(index);
            cancel();
            setState('paused');
          }}
        >
          {playing ? <Pause /> : <Play />}
          {playing ? 'Pause' : state === 'paused' ? 'Resume' : 'Read aloud'}
        </Button>
        <Button
          className="size-11"
          variant="outline"
          aria-label="Previous passage"
          disabled={!index}
          onClick={() => seek(index - 1)}
        >
          <ChevronsLeft />
        </Button>
        <Button
          className="size-11"
          variant="outline"
          aria-label="Next passage"
          disabled={index >= chunks.length - 1}
          onClick={() => seek(index + 1)}
        >
          <ChevronsRight />
        </Button>
        <Button
          className="size-11"
          variant="outline"
          aria-label="Stop"
          disabled={!playing && !index && state !== 'paused'}
          onClick={() => {
            cancel();
            setState('ready');
            setIndex(0);
          }}
        >
          <Square />
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Resume repeats the current passage. Choose a WAV voice to save audio.
      </p>
      <ErrorBanner error={error} />
    </>
  );
}

function WavePlayer({ text, voice, onStart }: { text: string; voice: string; onStart: () => void }) {
  const [audio, setAudio] = useState<Blob>();
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const worker = useRef<Worker | null>(null);
  function stop() {
    worker.current?.terminate();
    worker.current = null;
  }
  useEffect(() => stop, []);
  useEffect(() => {
    if (!audio) return;
    const url = URL.createObjectURL(audio);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [audio]);

  function make() {
    setError('');
    try {
      const script = englishScript(text);
      const job = new Worker(assets + '/voice-worker.js');
      onStart();
      worker.current = job;
      setBusy(true);
      const finish = (output?: Blob) => {
        if (worker.current !== job) return;
        stop();
        setBusy(false);
        if (output) setAudio(output);
        else
          setError('Could not create audio. Check your connection for the voice download or try less text.');
      };
      job.onmessage = (e) => finish(e.data);
      job.onerror = () => finish();
      job.postMessage({ voice, script });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Voice unavailable.');
    }
  }

  return (
    <>
      <p className="text-sm text-muted-foreground">
        Create an English recording on this device. The first use loads a 22 MB voice pack from this site. Up
        to 6,000 characters. Accents are simplified.
      </p>
      {src && audio ? (
        <>
          <audio className="w-full min-w-0" controls src={src} aria-label="Listen to generated speech" />
          <Button className="h-11" onClick={() => downloadFile(audio, 'narration.wav')}>
            <Download /> Download WAV
          </Button>
        </>
      ) : busy ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span role="status">Preparing speech…</span>
          <Button
            variant="outline"
            className="h-11"
            onClick={() => {
              stop();
              setBusy(false);
            }}
          >
            Cancel
          </Button>
        </div>
      ) : (
        <Button className="h-11" disabled={!text} onClick={make}>
          <Headphones /> Create audio
        </Button>
      )}
      <ErrorBanner error={error} />
    </>
  );
}

export function Player({ text, revision }: { text: string; revision: number }) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [choice, setChoice] = useState('');
  const [speed, setSpeed] = useState(1);
  useEffect(() => {
    const synth = window.speechSynthesis;
    const refresh = () => setVoices(installed());
    refresh();
    synth?.addEventListener('voiceschanged', refresh);
    return () => synth?.removeEventListener('voiceschanged', refresh);
  }, []);
  const id = (v: SpeechSynthesisVoice) => 'local-' + v.voiceURI + '-' + v.lang;
  const preferred = voices.find((v) => v.default) ?? voices[0];
  const selected = choice || (preferred ? id(preferred) : 'slt');
  const device = voices.find((v) => id(v) === selected);
  return (
    <Panel className="min-w-0">
      <PanelHeader title="Listen" className="h-12">
        <Headphones className="mr-2 size-4 text-primary" />
      </PanelHeader>
      <div className="grid min-w-0 grid-cols-1 gap-4 p-4">
        <label className="grid min-w-0 gap-1.5 font-medium">
          Voice
          <select
            className="h-11 w-full min-w-0 rounded-md border bg-background px-2 font-normal"
            value={selected}
            onChange={(e) => setChoice(e.target.value)}
          >
            {voices.length > 0 && (
              <optgroup label="Installed on this device">
                {voices.map((v) => (
                  <option key={id(v)} value={id(v)}>
                    {v.name} · {v.lang}
                  </option>
                ))}
              </optgroup>
            )}
            {!device && selected.startsWith('local-') && (
              <option disabled value={selected}>
                Voice no longer available
              </option>
            )}
            <optgroup label="English audio export">
              <option value="slt">English US · Flite SLT · WAV</option>
              <option value="rms">English US · Flite RMS · WAV</option>
            </optgroup>
          </select>
        </label>
        {voices.length === 0 && (
          <p className="text-xs text-muted-foreground">
            No installed local voices detected. You can use either WAV voice without a GPU.
          </p>
        )}
        {device ? (
          <>
            <label className="grid gap-1">
              <span className="flex justify-between font-medium">
                Reading speed <span className="tabular-nums">{speed.toFixed(1)}×</span>
              </span>
              <input
                type="range"
                className="h-8 w-full accent-primary"
                min={0.6}
                max={2}
                step={0.1}
                value={speed}
                onChange={(e) => setSpeed(+e.target.value)}
              />
            </label>
            <DevicePlayer
              key={[revision, selected, speed].join(':')}
              voice={device}
              speed={speed}
              text={text}
            />
          </>
        ) : selected.startsWith('local-') ? (
          <p role="alert">Select a new local voice.</p>
        ) : (
          <WavePlayer
            key={revision + selected}
            text={text}
            voice={selected}
            onStart={() => setChoice(selected)}
          />
        )}
      </div>
    </Panel>
  );
}
