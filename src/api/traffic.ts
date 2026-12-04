import { ClashAPIConfig } from '~/types';

import { buildWebSocketURL, getURLAndInit } from '../misc/request-helper';

const endpoint = '/traffic';
const textDecoder = new TextDecoder('utf-8');

const Size = 300;

export type TrafficSample = {
  /** Unix timestamp in seconds, strictly monotonic for chart rendering */
  time: number;
  up: number;
  down: number;
};

type TrafficListener = (sample: TrafficSample) => void;

const traffic = {
  samples: [] as TrafficSample[],
  size: Size,
  subscribers: [] as TrafficListener[],

  appendData(o: { up: number; down: number }) {
    const nowSec = Math.floor(Date.now() / 1000);
    const prevTime = this.samples.length > 0 ? this.samples[this.samples.length - 1].time : 0;
    const sample: TrafficSample = {
      time: nowSec > prevTime ? nowSec : prevTime + 1,
      up: o.up,
      down: o.down,
    };

    if (this.samples.length >= this.size) {
      this.samples.shift();
    }
    this.samples.push(sample);

    this.subscribers.forEach((f) => f(sample));
  },

  subscribe(listener: TrafficListener) {
    this.subscribers.push(listener);
    return () => {
      const idx = this.subscribers.indexOf(listener);
      if (idx >= 0) this.subscribers.splice(idx, 1);
    };
  },
};

export type TrafficStream = typeof traffic;

let fetched = false;
let decoded = '';

function parseAndAppend(x: string) {
  traffic.appendData(JSON.parse(x));
}

function pump(reader: ReadableStreamDefaultReader): Promise<void> {
  return reader.read().then(({ done, value }) => {
    const str = textDecoder.decode(value, { stream: !done });
    decoded += str;

    const splits = decoded.split('\n');

    const lastSplit = splits[splits.length - 1];

    for (let i = 0; i < splits.length - 1; i++) {
      parseAndAppend(splits[i]);
    }

    if (done) {
      parseAndAppend(lastSplit);
      decoded = '';

      console.log('GET /traffic streaming done');
      fetched = false;
      return;
    } else {
      decoded = lastSplit;
    }
    return pump(reader);
  });
}

// 1 OPEN
// other value CLOSED
// similar to ws readyState but not the same
// https://developer.mozilla.org/en-US/docs/Web/API/WebSocket/readyState
let wsState: number;
function fetchData(apiConfig: ClashAPIConfig) {
  if (fetched || wsState === 1) return traffic;
  wsState = 1;
  const url = buildWebSocketURL(apiConfig, endpoint);
  const ws = new WebSocket(url);
  ws.addEventListener('error', function (_ev) {
    wsState = 3;
  });
  ws.addEventListener('close', function (_ev) {
    wsState = 3;
    fetchDataWithFetch(apiConfig);
  });
  ws.addEventListener('message', function (event) {
    parseAndAppend(event.data);
  });
  return traffic;
}

function fetchDataWithFetch(apiConfig: ClashAPIConfig) {
  if (fetched) return traffic;
  fetched = true;
  const { url, init } = getURLAndInit(apiConfig);
  fetch(url + endpoint, init).then(
    (response) => {
      if (response.ok && response.body) {
        const reader = response.body.getReader();
        pump(reader);
      } else {
        fetched = false;
      }
    },
    (err) => {
      console.log('fetch /traffic error', err);
      fetched = false;
    },
  );
  return traffic;
}

export { fetchData };
