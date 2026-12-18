/* Disasters and other events on the 64 x 32 event map. */
#include "sim.h"
#include <string.h>

void raze_cell(int cx, int cy)
{
    int i = TI(cx * 2, cy * 2);
    P.tileMap[i] &= 0x80ff;
    P.tileMap[i + 1] &= 0x80ff;
    P.tileMap[i + 64] &= 0x80ff;
    P.tileMap[i + 65] &= 0x80ff;
}

/* mirrors a coarse position at the poles; returns 1 if a pole was crossed */
static int over_pole(int *x, int *y)
{
    int p = 0;
    if (*y < 0) { *y = -1 - *y; *x += 32; p = 1; }
    if (*y > 31) { *y = 63 - *y; *x += 32; p = 1; }
    *x &= 63;
    return p;
}

/* a disc of new magma direction and speed around a coarse position */
static void stir_magma(int cx, int cy, int flow)
{
    for (int a = 0; a < 11; a++)
        for (int b = 0; b < 11; b++)
            if (T.tDisc11[a * 11 + b] < 6) {
                int nx = cx + a - 5, ny = cy + b - 5;
                int p = over_pole(&nx, &ny);
                P.magmaMap[CC(nx, ny)] = p ? (flow & 0xf0) + T.tOpp2[flow & 7] : flow;
            }
    P.dirty[DIRTY_MAGMA] = 1;
}

/* tidal waves in all eight directions; chance n: each direction with probability (n-1)/n, 0 = all */
void spawn_tidal_waves(int x, int y, int chance)
{
    for (int d = 1; d < 9; d++) {
        if (chance != 0 && rnd(chance) == 0) continue;
        int nx = T.tDirX[d] + x / 2, ny = T.tDirY[d] + y / 2;
        if (ny > 31) { ny = 31; nx += 32; }
        else if (ny < 0) { ny = 0; nx += 32; }
        nx &= 63;
        if (!(P.eventMap[CC(nx, ny)] & 15) && P.tileMap[TI(nx * 2, ny * 2)] & T_OCEAN) P.eventMap[CC(nx, ny)] = 0xe0 + d;
    }
}

static void clear_life(unsigned i)
{
    /* sic: at the right edge the original writes past the life map, into the recorded Earth map */
    if (i < MAP_W * MAP_H) P.lifeMap[i] = 0;
    else if (i < MAP_W * MAP_H + sizeof P.earthMap) P.earthMap[i - MAP_W * MAP_H] = 0;
}

static void meteor(int x, int y)
{
    int i = TI(x, y);
    if (P.tileMap[i] & T_OCEAN) {
        P.atm[H2O] += 200;
        spawn_tidal_waves(x, y, 0);
        clear_life(i);
        clear_life(i + 64);
        clear_life(i + 1);
        clear_life(i + 65);
    } else {
        P.atm[DUST] += 2000;
        int rim = rnd(4) + 2;
        for (int a = 0; a < 11; a++)
            for (int b = 0; b < 11; b++) {
                int nx = (a + x - 5) & 127, ny = (b + y - 5) & 63, d = T.tDisc11[a * 11 + b];
                if (d > rim) continue;
                uint16_t *t = &P.tileMap[TI(nx, ny)];
                *t = (*t & T_ALT) >> 1 | (*t & T_OCEAN);
                P.lifeMap[TI(nx, ny)] = 0;
                if (d == rim) *t += 6;
                if ((*t & T_ALT) < P.seaLevel) {                /* crater lake */
                    *t |= T_OCEAN;
                    P.seaTemp[CI(nx, ny)] = 63;
                } else {
                    *t &= ~T_OCEAN;
                    P.seaTemp[CI(nx, ny)] = 0;
                }
            }
    }
    P.dirty[DIRTY_TERRAIN] = 1;
}

static void volcano(int x, int y)
{
    if (P.tileMap[TI(x, y)] & T_OCEAN) spawn_tidal_waves(x, y, 2);
    for (int k = 0; k < 400; k++) {
        int nx = rnd_min2_signed(11) + x, ny = rnd_min2_signed(11) + y;
        if (ny < 0) { ny = -1 - ny; nx += 64; }
        if (ny > 63) { ny = 127 - ny; nx += 64; }
        uint16_t *t = &P.tileMap[TI(nx & 127, ny)];
        int r = rnd(P.pCoreHeat + 1), h = (*t & T_ALT) + r;
        *t = (*t & T_OCEAN) | (h > 31 ? 31 : h);
        P.lifeMap[TI(nx & 127, ny)] = 0;
    }
    average_altitude();
    set_sea_level();
    P.atm[CO2] += 500;
    P.atm[DUST] += 1500;
    P.atm[N2] += 7500;
    P.dirty[DIRTY_TERRAIN] = 1;
}

static void atomic_blast(int x, int y)
{
    int i = TI(x & 126, y & 62);
    P.lifeMap[i] = P.lifeMap[i + 64] = P.lifeMap[i + 1] = P.lifeMap[i + 65] = 0;
    P.airTemp[CI(x, y)] = 0;
    P.rainMap[CI(x, y)] = 0;
    P.atm[DUST] += 500;
    P.dirty[DIRTY_AIRTEMP] = P.dirty[DIRTY_RAIN] = 1;
    /* bombing a nanotech city frees the machines */
    if ((P.tileMap[i] & T_TECH) == T_TECH || (P.tileMap[i + 64] & T_TECH) == T_TECH || (P.tileMap[i + 1] & T_TECH) == T_TECH ||
        (P.tileMap[i + 65] & T_TECH) == T_TECH)
        P.lifeMap[i] = 0xf0;
}

void apply_event(int x, int y, int type)
{
    switch (type) {
    case EV_TIDAL: {                                            /* heads for the highest neighbour */
        int dir = 1, best = 0;
        for (int d = 1; d < 9; d++) {
            int h = P.tileMap[TI((T.tDirX[d] + x) & 127, (T.tDirY[d] + y) & 63)] & T_ALT;
            if (h > best) { best = h; dir = d; }
        }
        P.eventMap[CI(x, y)] = dir + 0x10;
        break;
    }
    case EV_METEOR: meteor(x, y); break;
    case EV_VOLCANO: volcano(x, y); break;
    case EV_ATOMIC: atomic_blast(x, y); /* fall through */
    case EV_WAR:
    case EV_10: raze_cell(x >> 1, y >> 1); break;
    case EV_FIRE:
        if (P.tileMap[TI(x, y)] & T_OCEAN) P.eventMap[CI(x, y)] = 0;
        break;
    case EV_QUAKE: {
        int s = rnd(256) / ((int16_t)(P.millionYears / 1200) + P.pCoreForm + 1);
        if (s > 15) s = 15;
        stir_magma(x / 2, y / 2, rnd(8) + s * 16);
        /* sic: looks at the tile with halved coordinates */
        if (P.tileMap[TI(x / 2, y / 2)] & T_OCEAN) spawn_tidal_waves(x / 2, y / 2, 2);
        break;
    }
    case EV_SMOG: P.atm[DUST] += 50; break;
    }
}

void start_event(int x, int y, int type)
{
    uint8_t *e = &P.eventMap[CI(x, y)];
    if (*e & 15) return;                                        /* something is going on here already */
    *e = (uint8_t)(type * 16 + 4);
    apply_event(x, y, type);
    msg(MSG_EVENT, type, x, y);
}

/* the player's earthquake: direction chosen by hand */
void start_earthquake(int x, int y, int dir)
{
    uint8_t *e = &P.eventMap[CI(x, y)];
    if (*e & 15) return;
    *e = EV_QUAKE * 16 + 4;
    if (P.tileMap[TI(x, y)] & T_OCEAN) spawn_tidal_waves(x, y, 2);
    int s = 255 / ((int16_t)(P.millionYears / 1200) + P.pCoreForm + 1);
    if (s > 15) s = 15;
    stir_magma(x / 2, y / 2, s * 16 + dir);
    msg(MSG_EVENT, EV_QUAKE, x, y);
}

/* moves one coarse step in direction d; crossing a pole turns the direction around */
static int travel(int x, int y, int *d)
{
    int nx = T.tDirX[*d] + x, ny = T.tDirY[*d] + y;
    if (ny < 0 || ny > 31) {
        ny = ny < 0 ? 0 : 31;
        nx += 32;
        *d = T.tOpp2[*d - 1] + 1;
    }
    return CC(nx & 63, ny);
}

static void hurricane(int x, int y)
{
    int i = CC(x, y);
    P.eventMap[i] = 0;
    if (rnd(24) == 0) {                                         /* turns into a tidal wave */
        P.eventMap[i] = P.seaCurrent[i] + 0x10;
        return;
    }
    int d = P.seaCurrent[i];
    if (!(P.tileMap[TI(x * 2, y * 2)] & T_OCEAN) || !d) return;
    if (rnd(12) == 0) {
        d += rnd(3) - 1;
        if (d > 8) d = 1;
    }
    int j = travel(x, y, &d);
    P.rainMap[j] = 200;
    if (!P.eventMap[j]) P.eventMap[j] = d < 2 || d > 5 ? 0x04 : 0xd4;   /* cells not yet visited wait one round */
    raze_cell(x, y);
    P.dirty[DIRTY_RAIN] = 1;
}

static void tidal_wave(int x, int y)
{
    int i = TI(x * 2, y * 2);
    raze_cell(x, y);
    P.lifeMap[i] &= 0x1f;
    P.lifeMap[i + 1] &= 0x1f;
    P.lifeMap[i + 64] &= 0x1f;
    P.lifeMap[i + 65] &= 0x1f;
    if (P.tileMap[i] & T_OCEAN && rnd(16) != 0 && (P.tileMap[i] & T_BIOME) != 0x20) {
        int d = P.eventMap[CC(x, y)] & 15;
        int j = travel(x, y, &d);
        P.eventMap[j] = d < 2 || d > 5 ? d + 0x10 : d + 0xe0;
    }
    P.eventMap[CC(x, y)] = 0;
}

static void plague(int x, int y)
{
    uint16_t *t = &P.tileMap[TI(x * 2 + (P.simTick & 1), y * 2 + (P.simTick >> 1 & 1))];
    P.eventMap[CC(x, y)]--;
    *t &= ~T_TRAVEL;
    if (!(*t & T_HUMAN) || *t & T_TERRA) return;
    *t &= 0x80ff;
    int k = P.simTick & 3, nx = x, ny = y;                      /* the survivors carry it to a neighbour */
    if (k == 0) nx = x - 1;
    else if (k == 2) nx = x + 1;
    else if (k == 1) { if (y < 1) nx = x + 32; else ny = y - 1; }
    else if (y > 30) nx = x + 32;
    else ny = y + 1;
    start_event((nx & 63) * 2, ny * 2, k < 2 ? EV_PLAGUE : EV_PLAGUE_W);
}

void do_events(void)
{
    memset(P.eventCount, 0, sizeof P.eventCount);
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < CO_H; y++) {
            int i = CC(x, y);
            uint8_t *e = &P.eventMap[i];
            if (!*e) continue;
            /* one of the four tiles per tick */
            int t = TI(x * 2 + (P.simTick & 1), y * 2 + (P.simTick >> 1 & 1));
            P.eventCount[*e >> 4]++;
            switch (*e >> 4) {
            case EV_HURRICANE: hurricane(x, y); break;
            case EV_TIDAL: tidal_wave(x, y); break;
            case EV_ATOMIC:
                if (!(--*e & 15)) *e = EV_RADIATION * 16 + 1;
                break;
            case EV_FIRE:
                --*e;
                P.tileMap[t] &= T_OCEAN | T_ALT;
                P.lifeMap[t] = 0;
                P.airTemp[i] += (256 - P.airTemp[i]) / 2;
                P.rainMap[i] >>= 1;
                P.atm[O2] -= 400;
                P.dirty[DIRTY_AIRTEMP] = P.dirty[DIRTY_RAIN] = 1;
                break;
            case EV_WAR:
                --*e;
                P.tileMap[t] &= 0x80ff;
                P.lifeMap[t] = 0;
                break;
            case EV_RADIATION:                                  /* stays for ages on land */
                if (rnd(T.tEventRate[P.timeScale]) != 0) {
                    P.tileMap[t] &= T_OCEAN | T_ALT;
                    if (P.lifeMap[t] < 0xf0) P.lifeMap[t] = 0;
                    if (!(P.tileMap[TI(x * 2, y * 2)] & T_OCEAN)) break;
                }
                *e = 0;
                break;
            case EV_9:
            case EV_SMOG:
                --*e;
                P.lifeMap[t] = 0;
                break;
            case EV_PLAGUE: plague(x, y); break;
            case EV_HURRICANE_W:
                P.rainMap[i] = 200;
                *e = EV_HURRICANE * 16 + 4;
                P.dirty[DIRTY_RAIN] = 1;
                break;
            case EV_TIDAL_W: *e = P.tileMap[TI(x * 2, y * 2)] & T_OCEAN ? (*e & 15) + 0x10 : 0; break;
            case EV_PLAGUE_W: *e = EV_PLAGUE * 16 + 4; break;
            default: --*e;
            }
            if (!(*e & 15)) *e = 0;
        }
    P.cntWar += P.eventCount[EV_ATOMIC] + P.eventCount[EV_WAR];
    P.cntPlague += P.eventCount[EV_PLAGUE] + P.eventCount[EV_PLAGUE_W];
    P.cntPollution += P.eventCount[EV_RADIATION] + P.eventCount[EV_SMOG] + P.eventCount[EV_9];
}
