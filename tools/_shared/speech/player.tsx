'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronsLeft, ChevronsRight, Download, Headphones, Pause, Play, Square } from 'lucide-react';
import { Panel, PanelHeader } from '@/components/tools/panel';
import { ErrorBanner } from '@/components/tools/error-banner';
import { Button } from '@/components/ui/button';
import { downloadFile } from '@/lib/download';
import { kokoroAssets, narrators, profiles } from '@/lib/speech/voices';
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
  // The browser queues one utterance at a time. Read the latest rate even
  // when the previous utterance's end callback belongs to an older render.
  const rate = useRef(speed);
  useEffect(() => {
    rate.current = speed;
  }, [speed]);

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
    utterance.rate = rate.current;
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
          className="h-11 grow hover:opacity-100 hover:shadow-md"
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
        Speed changes take effect on the next passage. Pause and resume to repeat this one.
      </p>
      <ErrorBanner error={error} />
    </>
  );
}

function Speed({ speed, change }: { speed: number; change: (rate: number) => void }) {
  return (
    <div className="grid min-w-0 gap-1">
      <label className="grid gap-1 font-medium">
        <span className="flex justify-between">
          Reading speed <span className="tabular-nums text-primary">{speed}×</span>
        </span>
        <input
          type="range"
          className="h-8 w-full min-w-0 accent-primary"
          min={0.6}
          max={2}
          step={0.05}
          value={speed}
          aria-valuetext={speed + ' times normal speed'}
          onChange={(e) => change(+e.target.value)}
        />
      </label>
      <div className="grid grid-cols-5 gap-1">
        {[0.75, 1, 1.25, 1.5, 2].map((value) => (
          <Button
            key={value}
            type="button"
            variant={speed === value ? 'default' : 'outline'}
            className="h-10 min-w-0 px-0 text-xs tabular-nums hover:opacity-100"
            aria-pressed={speed === value}
            onClick={() => change(value)}
          >
            {value}×
          </Button>
        ))}
      </div>
    </div>
  );
}

function WavePlayer({
  text,
  voice,
  speed,
  onStart,
}: {
  text: string;
  voice: string;
  speed: number;
  onStart: () => void;
}) {
  const natural = narrators.some(([id]) => id === voice);
  const [audio, setAudio] = useState<{ blob: Blob; speed: number }>();
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const sample = useRef<HTMLAudioElement | null>(null);
  const worker = useRef<Worker | null>(null);

  function stop() {
    worker.current?.terminate();
    worker.current = null;
    sample.current?.pause();
    sample.current = null;
  }
  useEffect(() => stop, []);
  useEffect(() => {
    if (!audio) return;
    const url = URL.createObjectURL(audio.blob);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [audio]);
  useEffect(() => {
    if (player.current && audio) {
      player.current.defaultPlaybackRate = speed / audio.speed;
      player.current.playbackRate = speed / audio.speed;
    }
    if (sample.current) sample.current.playbackRate = speed;
  }, [speed, audio, src, progress]);

  function preview() {
    setError('');
    if (previewing) {
      stop();
      setPreviewing(false);
      return;
    }
    onStart();
    const sound = new Audio(profiles + voice + '.mp3');
    sample.current = sound;
    sound.defaultPlaybackRate = speed;
    sound.playbackRate = speed;
    setPreviewing(true);
    sound.onended = () => {
      if (sample.current === sound) setPreviewing(false);
    };
    sound.play().catch(() => {
      if (sample.current !== sound) return;
      setPreviewing(false);
      setError('Could not play this sample. Check your connection and try again.');
    });
  }

  function make() {
    setError('');
    stop();
    setPreviewing(false);
    player.current?.pause();
    try {
      const script = englishScript(text);
      const job = natural
        ? new Worker(kokoroAssets + 'natural-worker.js', { type: 'module' })
        : new Worker(assets + '/flite-speed.js');
      onStart();
      worker.current = job;
      setProgress('Preparing speech…');
      const finish = (output?: Blob) => {
        if (worker.current !== job) return;
        stop();
        setProgress('');
        if (output) setAudio({ blob: output, speed });
        else
          setError(
            'Could not create audio. Check your connection, shorten the text or try a lightweight voice.',
          );
      };
      job.onmessage = (e) => {
        if (worker.current !== job) return;
        if (typeof e.data === 'string') setProgress(e.data);
        else finish(e.data);
      };
      job.onerror = () => finish();
      job.postMessage({ voice, script, speed });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Voice unavailable.');
    }
  }

  return (
    <>
      {progress ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="status">
            <p>{progress}</p>
            {natural && (
              <p className="mt-1 text-xs text-muted-foreground">
                This can take several minutes. Keep this tab open.
              </p>
            )}
          </div>
          <Button
            variant="outline"
            className="h-11"
            onClick={() => {
              stop();
              setProgress('');
            }}
          >
            Cancel
          </Button>
        </div>
      ) : src && audio ? (
        <>
          <audio
            ref={player}
            className="w-full min-w-0"
            controls
            controlsList="nodownload noplaybackrate"
            src={src}
            aria-label="Listen to generated speech"
          />
          {audio.speed === speed ? (
            <Button
              className="h-11 hover:opacity-100 hover:shadow-md"
              onClick={() => downloadFile(audio.blob, 'narration.wav')}
            >
              <Download /> Download WAV
            </Button>
          ) : (
            <>
              <p role="status" className="text-sm text-muted-foreground">
                Playback is now {speed}×. Update the recording to save it at this speed.
              </p>
              <Button className="h-11 hover:opacity-100 hover:shadow-md" onClick={make}>
                <Headphones /> Update WAV to {speed}×
              </Button>
            </>
          )}
        </>
      ) : (
        <>
          {natural && (
            <Button variant="outline" className="h-11" onClick={preview}>
              {previewing ? <Square /> : <Play />}
              {previewing ? 'Stop preview' : 'Preview voice'}
            </Button>
          )}
          <p className="text-sm text-muted-foreground">
            {natural
              ? 'Creating audio loads about 125 MB on first use. Start with a short passage. For faster results, choose a lightweight voice.'
              : 'This lightweight voice loads 22 MB on first use.'}{' '}
            Your text stays on this device. Save up to 6,000 English characters at the selected speed.
          </p>
          <Button className="h-11 hover:opacity-100 hover:shadow-md" disabled={!text} onClick={make}>
            <Headphones /> Create audio
          </Button>
        </>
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
  const selected = choice || (preferred ? id(preferred) : 'af_heart');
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
            <optgroup label="Natural voices · WAV">
              {narrators.map(([key, name]) => (
                <option key={key} value={key}>
                  {name} · {key.startsWith('a') ? 'US' : 'UK'} English · {key[1] === 'f' ? 'Female' : 'Male'}
                </option>
              ))}
            </optgroup>
            <optgroup label="Lightweight voices · WAV">
              <option value="slt">English US · Flite SLT · WAV</option>
              <option value="rms">English US · Flite RMS · WAV</option>
            </optgroup>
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
          </select>
        </label>
        {device && (
          <Button variant="outline" className="h-11" onClick={() => setChoice('af_heart')}>
            Try natural voices & save WAV
          </Button>
        )}
        <Speed speed={speed} change={setSpeed} />
        {device ? (
          <DevicePlayer key={revision + selected} voice={device} speed={speed} text={text} />
        ) : selected.startsWith('local-') ? (
          <p role="alert">Select a new local voice.</p>
        ) : (
          <WavePlayer
            key={revision + selected}
            text={text}
            voice={selected}
            speed={speed}
            onStart={() => setChoice(selected)}
          />
        )}
      </div>
    </Panel>
  );
}
