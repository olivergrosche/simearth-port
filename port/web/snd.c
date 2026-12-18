/* Music and sounds of SimEarth: player for the resource type 5 note lists, with an own simplified model of the AdLib chip (OPL2).
   Format (DOS version, interrupt handler 22eb:0598): 4 bytes per event: u16 time (64 units per timer tick, 1193182/0x4800 Hz),
   u8 pitch<<2|voice (pitch 0 = note off, 0xfe = end, 0xff = repeat), u8 instrument<<4|volume.
   Instruments: 16 x 28 words (13 parameters for each operator, then the two wave forms), DOS exe 22eb:00aa. */
#include "../sim/sim.h"
#include <string.h>
#define X(n) __attribute__((export_name(n)))
__attribute__((import_module("js"), import_name("sin"))) double js_sin(double);
__attribute__((import_module("js"), import_name("pow"))) double js_pow(double, double);
#define RATE 44100.0
#define TICK (1193182.0 / 0x4800)
#define NV 3

typedef struct {
    int am, vib, eg, ksr, mult, ksl, tl, ar, dr, sl, rr, wave;
    int state;                          /* 0 off, 1 attack, 2 decay, 3 sustain, 4 release */
    float phase, env, out1, out2;       /* env: attenuation in dB, 0 loud, 96 silent */
} Op;
typedef struct { Op op[2]; int fnum, block, fb, con, inst, tl0[2], fm; } Voice;
typedef struct { Voice v[NV]; uint8_t ev[4096]; int pos, tick, on, tail; double wait, lfo; } Player;

static Player pl[2];
static int16_t inst[16 * 28];
static uint8_t in[4096];
static float out[8192], sine[1024], amp[96 * 8 + 1], atk[80], dec[80];
static const float mult_tab[16] = { 0.5f, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 12, 12, 15, 15 };
static const int ksl_rom[16] = { 0, 32, 40, 45, 48, 51, 53, 55, 56, 58, 59, 60, 61, 62, 63, 64 };
static const int fnum_tab[12] = { 343, 363, 385, 408, 432, 458, 485, 514, 544, 577, 611, 647 };

X("snd_inst") void *snd_inst(void) { return inst; }
X("snd_in") void *snd_in(void) { return in; }
X("snd_out") void *snd_out(void) { return out; }

X("snd_init") void snd_init(void)
{
    for (int i = 0; i < 1024; i++) sine[i] = (float)js_sin(i * 6.283185307179586 / 1024);
    for (int i = 0; i <= 96 * 8; i++) amp[i] = i == 96 * 8 ? 0 : (float)js_pow(10, -i / 160.0);
    for (int r = 0; r < 80; r++) {
        int d = r > 60 ? 60 : r;
        atk[r] = r >= 60 ? 0 : (float)(2.826 * RATE * js_pow(2, -(r - 4) / 4.0));                  /* 2826 ms at rate 4 */
        dec[r] = r < 4 ? 0 : (float)(96.0 / (39.28 * RATE * js_pow(2, -(d - 4) / 4.0)));           /* 96 dB in 39.28 s */
    }
}

static int lim(int v) { return v < 0 ? 0 : v > 79 ? 79 : v; }

static void set_op(Op *o, const int16_t *p, int wave)
{
    o->ksl = p[0] & 3; o->mult = p[1] & 15; o->ar = p[3] & 15; o->sl = p[4] & 15; o->eg = p[5] != 0; o->dr = p[6] & 15; o->rr = p[7] & 15;
    o->tl = p[8] & 63; o->am = p[9] != 0; o->vib = p[10] != 0; o->ksr = p[11] != 0; o->wave = wave & 3;
}

static void timbre(Voice *v, int n)
{
    const int16_t *p = inst + n * 28;
    set_op(&v->op[0], p, p[26]); set_op(&v->op[1], p + 13, p[27]);
    v->fb = p[2] & 7; v->con = p[12] ? 0 : 1; v->inst = n;
    v->tl0[0] = v->op[0].tl; v->tl0[1] = v->op[1].tl;
}

static void volume(Voice *v, int vol)                /* the modulator is only scaled when both operators are heard */
{
    for (int i = v->con ? 0 : 1; i < 2; i++) v->op[i].tl = 63 - (((63 - v->tl0[i]) * vol + 64) >> 7);
}

static void key(Voice *v, int on)
{
    for (int i = 0; i < 2; i++) {
        Op *o = &v->op[i];
        if (on && (o->state == 0 || o->state == 4)) { o->state = 1; o->phase = 0; }
        else if (!on && o->state) o->state = 4;
    }
}

static float op_run(Op *o, const Voice *v, float mod, float trem, float vibr)
{
    int rof = v->block * 2 + (v->fnum >> 9 & 1);
    if (!o->ksr) rof >>= 2;
    switch (o->state) {
    case 0: return o->out2 = o->out1, o->out1 = 0;
    case 1: {
        if (!o->ar) break;
        float n = atk[lim(o->ar * 4 + rof)];
        if (n <= 1) o->env = 0; else o->env -= (o->env + 2.0f) * (3.9f / n);
        if (o->env <= 0.05f) { o->env = 0; o->state = 2; }
        break;
    }
    case 2: {
        float sl = o->sl == 15 ? 93.0f : o->sl * 3.0f;
        o->env += o->dr ? dec[lim(o->dr * 4 + rof)] : 0;
        if (o->env >= sl) { o->env = sl; o->state = 3; }
        break;
    }
    case 3: if (o->eg) break; /* fall through: not sustaining */
    case 4: o->env += o->rr ? dec[lim(o->rr * 4 + rof)] : 0; break;
    }
    if (o->env >= 96) { o->env = 96; if (o->state >= 3) o->state = 0; }
    float att = o->env + o->tl * 0.75f + (o->am ? trem : 0);
    if (o->ksl) {
        static const int shift[4] = { 8, 1, 2, 0 };
        int k = (ksl_rom[v->fnum >> 6 & 15] << 2) - ((8 - v->block) << 5);
        if (k > 0) att += (k >> shift[o->ksl]) * 0.1875f;
    }
    float a = att >= 96 ? 0 : amp[(int)(att * 8)], p = o->phase + mod, s;
    int i = (int)(p * 1024 + 1024 * 64) & 1023;
    s = sine[i];
    if (o->wave == 1 && i > 511) s = 0;
    else if (o->wave == 2 && s < 0) s = -s;
    else if (o->wave == 3) s = i & 256 ? 0 : sine[i & 255];
    o->phase += (float)(v->fnum * 49716.0 / (1 << (20 - v->block)) * mult_tab[o->mult] / RATE) * (o->vib ? vibr : 1);
    while (o->phase >= 1) o->phase -= 1;
    o->out2 = o->out1; o->out1 = s * a;
    return s * a;
}

/* starts the note list in snd_in() (n bytes) in player 0 (music) or 1 (effects) */
X("snd_start") void snd_start(int k, int n)
{
    Player *q = &pl[k];
    memset(q, 0, sizeof *q);
    if (n > 4092) n = 4092;
    memcpy(q->ev, in, n);
    q->ev[n + 2] = 0xfe;
    for (int i = 0; i < NV; i++) { q->v[i].inst = -1; q->v[i].op[0].env = q->v[i].op[1].env = 96; }
    q->on = n > 0;
}
X("snd_stop") void snd_stop(int k) { pl[k].on = 0; pl[k].tail = 0; }

static void step(Player *q)
{
    for (;;) {
        const uint8_t *e = q->ev + q->pos;
        int t = (e[0] | e[1] << 8) >> 6;
        if (t > q->tick) return;
        if ((e[2] & 0xfe) == 0xfe) {
            if (e[2] & 1 && q->pos) { q->pos = 0; q->tick = 0; return; }
            q->on = 0; q->tail = (int)(2 * RATE);
            for (int i = 0; i < NV; i++) key(&q->v[i], 0);
            return;
        }
        int c = e[2] & 3, p = e[2] >> 2;
        if (c < NV) {
            Voice *v = &q->v[c];
            if (!p) key(v, 0);
            else {
                if (v->inst != e[3] >> 4) timbre(v, e[3] >> 4);
                volume(v, (e[3] & 15) * 8 + 7);
                v->block = p / 12; v->fnum = fnum_tab[p % 12];
                key(v, 1);
            }
        }
        q->pos += 4;
        if (q->pos > 4088) { q->on = 0; return; }
    }
}

/* n samples (at most 8192) into snd_out(); returns 0 when there is nothing left to hear */
X("snd_render") int snd_render(int k, int n)
{
    Player *q = &pl[k];
    if (!q->on && q->tail <= 0) return 0;
    for (int i = 0; i < n; i++) {
        if (q->on) { if (q->wait <= 0) { step(q); q->tick++; q->wait += RATE / TICK; } q->wait -= 1; }
        else q->tail--;
        q->lfo += 1 / RATE; if (q->lfo > 1000) q->lfo -= 1000;
        float trem = (1 - sine[(int)(q->lfo * 3.7 * 1024) & 1023]) * 0.5f, vib = 1 + 0.00405f * sine[(int)(q->lfo * 6.07 * 1024) & 1023], s = 0;
        for (int j = 0; j < NV; j++) {
            Voice *v = &q->v[j];
            if (!v->op[0].state && !v->op[1].state) continue;
            float fb = v->fb ? (v->op[0].out1 + v->op[0].out2) * 4.0f / (1 << (9 - v->fb)) : 0;
            float m = op_run(&v->op[0], v, fb, trem, vib), c = op_run(&v->op[1], v, v->con ? 0 : m * 4.0f, trem, vib);
            s += v->con ? m + c : c;
        }
        out[i] = s * 0.3f;
    }
    return 1;
}
