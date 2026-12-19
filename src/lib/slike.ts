import type { ImageMetadata } from "astro";
import soba from "../assets/slike/spavaca-soba.webp";
import dnevna from "../assets/slike/dnevna-soba.webp";
import kuhinja from "../assets/slike/kuhinja.webp";
import kafa from "../assets/slike/kafa.webp";
import kupatilo from "../assets/slike/kupatilo.webp";
import dvoriste from "../assets/slike/dvoriste.webp";
import ulaz from "../assets/slike/ulaz.webp";
import peskiri from "../assets/slike/peskiri-i-posteljina.webp";
import slatkisi from "../assets/slike/slatkisi.webp";
import led0 from "../assets/slike/kupatilo-led-narandzasto.webp";
import led1 from "../assets/slike/kupatilo-led-crveno.webp";
import led2 from "../assets/slike/kupatilo-led-ljubicasto.webp";
import led3 from "../assets/slike/kupatilo-led-plavo.webp";

export const slike: Record<string, ImageMetadata> = { soba, dnevna, kuhinja, kafa, kupatilo, dvoriste, ulaz, peskiri, slatkisi };
export const led = [led0, led1, led2, led3];
