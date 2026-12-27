// Vstupní bod Obrany pro server i prohlížeč: upravená data + engine.
import puvodni from './data.js';
import { upravData } from './uprava-dat.js';
import { vytvorEngine } from './engine.js';

export const TD = upravData(puvodni);
export const novyEngine = () => vytvorEngine(TD);
