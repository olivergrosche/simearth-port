/* Random numbers, calendar, graph history, model sliders. */
#include "sim.h"
#include <string.h>

API SimMsgFn sim_msg;
API SimResFn sim_res;
void msg(int kind, int a, int b, int c) { if (sim_msg) sim_msg(kind, a, b, c); }

/* additive generator with five words of state; the state is part of the save file */
int rnd(int n)
{
    if (n == 0) return 0;
    uint16_t sum = 0;
    for (int i = 4; i > 0; i--) {
        P.rngState[i] = P.rngState[i - 1];
        sum += P.rngState[i];
    }
    P.rngState[0] = sum;
    int d = 0x7fff / n;
    int r = d ? (sum & 0x7fff) / d : 0;
    if (r < 0) return 0;
    return r < n ? r : n - 1;
}

int rnd_max2(int n) { int a = rnd(n), b = rnd(n); return a > b ? a : b; }
int rnd_min2(int n) { int a = rnd(n), b = rnd(n); return a < b ? a : b; }
int rnd_min2_signed(int n) { int a = rnd_min2(n); return rnd(2) ? -a : a; }

void mark_all_dirty(void) { for (int i = 0; i < 12; i++) P.dirty[i] = 1; }

void set_date(int32_t myr, int32_t yr)
{
    P.millionYears = myr;
    P.years = yr;
    P.yearTenths = 0;
    P.hv_f2d8 = -1;
}

/* dyears 0 = one tenth of a year */
void advance_date(int32_t dyears)
{
    if (P.millionYears > 10000) {                               /* the sun dies */
        msg(MSG_STORY, 13006, 0x24, 0);
        sterilize();
        scramble_terrain();
        set_sea_level();
        mark_all_dirty();
        P.timeScale = AGE_OVER;
        msg(MSG_AGE, 0, 0, 0);
        return;
    }
    if (P.timeScale == AGE_OVER) {
        msg(MSG_DATE, 0, 0, 0);
        return;
    }
    if (dyears == 0) {
        if (++P.yearTenths == 10) {
            P.yearTenths = 0;
            P.years++;
            if (P.years >= 1000000) { P.millionYears++; P.years -= 1000000; }
        }
    } else {
        P.years += dyears;
        while (P.years >= 1000000) { P.millionYears++; P.years -= 1000000; }
    }
    msg(MSG_DATE, P.timeScale, 0, 0);
}

/* 18 graphs with 32 points each, scaled to 0..239 */
void set_history(int idx, int32_t value)
{
    if (idx == -1) { P.historyPos = 31; return; }
    if (idx == 10) P.historyPos--;
    uint16_t *h = &P.history[idx * 32];
    memmove(h, h + 1, 31 * sizeof *h);
    int v = (int16_t)((int32_t)((uint32_t)T.tHistMul[idx] * (uint32_t)value) / T.tHistDiv[idx]);
    h[31] = v < 0 ? 0 : v < 240 ? v : 239;
}

void clear_history(void) { memset(P.history, 0, sizeof P.history); }

/* level 0/1: all sliders centred, 2: around the centre, 3: anything */
void init_sliders(int level)
{
    for (int i = 0; i < 40; i++) {
        if (level == 0 || level == 1) P.sliders[i] = 8;
        else if (level == 2) P.sliders[i] = rnd(6) + 5;
        else if (level == 3) P.sliders[i] = rnd(16);
    }
    P.sliders[30] = 15;
    P.sliders[31] = 10;
    P.sliders[32] = 5;
    P.sliders[33] = 0;
    P.sliders[34] = 0;
}

void apply_sliders(void)
{
    const int16_t *s = P.sliders;
    P.pVolcano = s[0];   P.pErosion = s[1];     P.pMeteor = s[2];    P.pDrift = s[3];
    P.pCoreHeat = s[4];  P.pCoreForm = s[5];    P.pAxialTilt = s[6];
    P.pSolar = s[10];    P.pCloudAlbedo = s[11] * 16; P.pGreenhouse = s[12]; P.pCloudForm = s[13] + 1;
    P.pRainfall = s[14]; P.pSurfaceAlbedo = s[15];    P.pAirSea = s[16] / 4;
    P.pThermTol = s[20]; P.pCO2Absorb = s[21];
    P.pReproduce = 8 - s[22] / 2; P.pAdvance = 8 - s[23] / 2; P.pMutate = 8 - s[24] / 2;
    int sum = 0;
    for (int i = 0; i < 5; i++) P.pWork[i] = s[30 + i] * 2;
    for (int i = 0; i < 5; i++) sum += s[35 + i];
    for (int i = 0; i < 5; i++) P.pInvest[i] = sum ? s[35 + i] * 1000 / sum : 0;
}

void show_hint(int hint)
{
    if (!hint) return;
    msg(MSG_HINT, hint, 0, 0);
    P.lastHint = P.hintTick;
}
