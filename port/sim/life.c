/* Biomes, microbes, animals and their evolution, daisies. lifeMap: high nibble class, low nibble species. */
#include "sim.h"

int hop(unsigned seq, int x, int y, int *nx, int *ny)
{
    int dir = seq & 3, dist = seq >> 2 & 3;
    if (!dist) return 0;
    if (dir == 0) x += dist;
    else if (dir == 1) x -= dist;
    else if (dir == 2) {
        if (y + dist < 64) y += dist;
        else { y = -1 - y - dist; x += 64; }
    } else {
        if (y - dist >= 0) y -= dist;
        else { y = dist - y; x += 64; }
    }
    *nx = x & 127;
    *ny = y & 63;
    return 1;
}

void count_terraformer(uint16_t t) { if (t & T_TERRA) P.terraCount[t >> 8 & 7]++; }

static int biome_at(int x, int y) { return P.tileMap[TI(x & 127, y & 63)] >> 5 & 7; }

/* does one of the neighbours (fewer and fewer, depending on the sequence number) already have biome b? */
static int neighbour_has(int seq, int x, int y, int b)
{
    switch (seq & 3) {
    case 0: if (biome_at(x - 1, y) == b) return 1; /* fall through */
    case 1: if (biome_at(x, y - 1) == b) return 1; /* fall through */
    case 2: if (biome_at(x + 1, y) == b) return 1; /* fall through */
    default: return biome_at(x, y + 1) == b;
    }
}

/* what the climate allows on land */
static int climate_biome(int x, int y)
{
    int air = P.airTemp[CI(x, y)], wet = P.rainMap[CI(x, y)] + P.co2Shortage, k;
    if (air >= 240) return 3;
    k = air > 160 ? 6 : air >= 56 ? 3 : 0;
    if (k && P.seaLevel + 12 < (P.tileMap[TI(x, y)] & T_ALT)) k -= 3;   /* mountains are a zone colder */
    if (wet > 30) k++;
    if (wet > 90) k++;
    return T.tBiomeWarm[k];
}

int biome_for_new_tile(int x, int y)
{
    if (!(P.tileMap[TI(x, y)] & T_OCEAN)) return climate_biome(x, y);
    if (P.seaTemp[CI(x, y)] < 20 && P.airTemp[CI(x, y)] < 30) {
        P.coldTiles++;
        return 1;                                               /* sea ice */
    }
    return 0;
}

int biome_for_tile(int x, int y)
{
    uint16_t t = P.tileMap[TI(x, y)];
    if (t & T_OCEAN) {
        if (P.seaTemp[CI(x, y)] > 54 || P.airTemp[CI(x, y)] > 54) return 0;
        P.coldTiles++;
        return 1;
    }
    P.biomeSeq++;
    int b = climate_biome(x, y);
    if ((t >> 8 & 0x3f) == 0x21) return b;                      /* biome factory */
    if (!(P.biomeSeq & 63) && P.autoLife) return b;             /* spontaneous */
    if (neighbour_has(P.biomeSeq, x, y, b)) return b;           /* spreads from next door */
    if (!P.autoLife && rnd(2) == 0) return 0;
    return t >> 5 & 7;
}

/* ---- animals ---- */

int life_spread(int x, int y, int life)
{
    int nx, ny;
    P.lifeSeq++;
    if (!hop(P.lifeSeq, x, y, &nx, &ny)) return 0;
    uint16_t t = P.tileMap[TI(nx, ny)];
    int b = t >> 5 & 7;
    if (t & T_HUMAN || (!b && !(t & T_OCEAN))) return 0;
    int h = T.tHabitat[(life >> 4) * 8 + b];
    if (!h) return 0;
    if (!(t & T_OCEAN)) { if (h < (P.lifeSeq & 7)) return 0; }
    else if (h <= P.seaLevel - (t & T_ALT)) return 0;           /* too deep */
    uint8_t *l = &P.lifeMap[TI(nx, ny)];
    if (T.tStrength[*l >> 2] > T.tStrength[life >> 2]) return 0;
    *l = life;
    return 1;
}

/* a lineage moves on: next species, or a jump to another class */
static void evolve(uint8_t *l, int life)
{
    if (rnd(P.pMutate) != 0) ++*l;
    else {
        int m = T.tMutateTo[life >> 2];
        *l = m ? m << 4 : 1;
    }
}

void life_step(int x, int y)
{
    uint8_t *l = &P.lifeMap[TI(x, y)];
    uint16_t t = P.tileMap[TI(x, y)];
    int life = *l, cls = life >> 4;
    P.lifeSeq++;
    if (!life) {
        if (P.lifeSeq & 0x1ff || !P.autoLife || !(t & T_OCEAN)) return;
        *l = 1;
    }
    if ((life & 15) == 15) {                                    /* top of its class: intelligence */
        if (life > 0x1f && P.timeScale < AGE_CIVILIZATION && (t & T_BIOME) > 0x40) {
            P.sapientX = x;
            P.sapientY = y;
            P.sapientClass = cls;
            return;
        }
        *l = 0;
        return;
    }
    P.lifeCount[cls]++;
    if (P.lifeBest[cls] < (life & 15) + 1) P.lifeBest[cls] = (life & 15) + 1;
    if (cls > 1 && cls < 15) {
        int warm = P.airTemp[CI(x, y)] >> 2, n = P.lifeSurvival;
        if (warm > P.pThermTol + 41) n = (int16_t)(P.lifeSurvival + P.pThermTol - warm + 41);
        if (n < 1 || rnd(n) == 0) { *l = 0; return; }
    }
    if (life_spread(x, y, life)) {
        if (rnd(P.pReproduce) == 0) {
            if (rnd(P.pAdvance) == 0) evolve(l, life);
            return;
        }
    } else {
        int h = T.tHabitat[cls * 8 + (P.tileMap[TI(x, y)] >> 5 & 7)];
        if (h && (!(t & T_OCEAN) || P.seaLevel - (t & T_ALT) < h)) return;
    }
    *l = 0;
}

/* ---- the geologic age knows microbes only ---- */

int ocean_life_spread(int x, int y, int life)
{
    int nx, ny;
    P.lifeSeq++;
    if (!hop(P.lifeSeq, x, y, &nx, &ny)) return 0;
    if (!(P.tileMap[TI(nx, ny)] & T_OCEAN) || P.lifeMap[TI(nx, ny)] > life) return 0;
    P.lifeMap[TI(nx, ny)] = life;
    return 1;
}

void ocean_life_step(int x, int y)
{
    uint8_t *l = &P.lifeMap[TI(x, y)];
    int ocean = P.tileMap[TI(x, y)] & T_OCEAN, life = *l, cls = life >> 4;
    P.lifeSeq++;
    if (!life) {
        if (P.lifeSeq & 0x1ff) return;
        if (P.autoLife && ocean) *l = 1;
    }
    if (cls > 1) {                                              /* many-celled: the next age begins */
        P.eukaryotesArrived = 1;
        P.eukaryoteX = x;
        P.eukaryoteY = y;
        return;
    }
    if ((cls == 0 || rnd(P.co2Shortage + 41) != 0) && ocean) {
        if (P.lifeBest[cls] < (life & 15) + 1) P.lifeBest[cls] = (life & 15) + 1;
        P.lifeCount[cls]++;
        if (!ocean_life_spread(x, y, life)) return;
        if (rnd(P.pReproduce) == 0) {
            if (rnd(P.pAdvance) != 0) evolve(l, life);
            return;
        }
    }
    *l = 0;
}

void geologic_life_scan(int phase)
{
    if (!P.lifeStarted) {
        for (int x = phase; x < MAP_W; x += 2)
            for (int y = 0; y < MAP_H; y++) count_terraformer(P.tileMap[TI(x, y)]);
        if (phase == 1) gas_cycle();
        int x = rnd(128), y = rnd(64);
        uint16_t t = P.tileMap[TI(x, y)];
        if (P.autoLife && t & T_OCEAN && P.seaLevel - (t & T_ALT) > 5) {
            P.lifeMap[TI(x, y)] = 1;
            msg(MSG_CENTER, x, y, 0);
            P.lifeStarted = 1;
            msg(MSG_STORY, 13005, 6, 0);
        }
        if (P.iceLevel < 0 && P.pRainfall && P.simTick % (49 / P.pRainfall) == 1) {
            int first = P.seaOffset + P.avgAltitude + P.iceLevel == 1;  /* vapour condenses, the sea rises */
            P.iceLevel++;
            if (first) msg(MSG_ALERT, 2, 0, 0);
        }
        return;
    }
    for (int x = 0; x < MAP_W; x++)
        for (int y = (x ^ (phase != 0)) & 1; y < MAP_H; y += 2) {
            ocean_life_step(x, y);
            count_terraformer(P.tileMap[TI(x, y)]);
        }
    if (phase) gas_cycle();
}

/* every other tile in both directions: biome first, then whatever lives there */
void biome_life_scan(int x0, int y0)
{
    for (int x = x0; x < MAP_W; x += 2)
        for (int y = y0; y < MAP_H; y += 2) {
            uint16_t *t = &P.tileMap[TI(x, y)];
            int b = biome_for_tile(x, y);
            P.biomeCount[b]++;
            *t = (*t & ~T_BIOME) | b << 5;
            life_step(x, y);
            count_terraformer(*t);
        }
}

/* ---- Daisyworld ---- */

int daisy_for_tile(int x, int y)
{
    P.biomeSeq++;
    int want = 7 - P.airTemp[CI(x, y)] / 31, is = biome_at(x, y);
    int fit = 8 - (want > is ? want - is : is - want);
    if (!(P.biomeSeq & 63) && P.autoLife) return want;
    if (fit != 0 && rnd_max2(fit) != 0 && neighbour_has(P.biomeSeq, x, y, want)) return want;
    if (!P.autoLife && rnd(4) == 0) return 0;
    return is;
}

void daisy_critters(int x, int y)
{
    int i = TI(x, y), life = P.lifeMap[i], nx, ny;
    if (P.tileMap[i] & T_BIOME) {
        P.lifeCount[life >> 4]++;
        if (life < 0x70) return;
        P.lifeSeq++;
        if (!hop(P.lifeSeq, x, y, &nx, &ny)) return;
        if (!(P.tileMap[TI(nx, ny)] & T_OCEAN)) P.lifeMap[TI(nx, ny)] = life;
        if (rnd(2) == 0) return;
        P.tileMap[i] &= ~T_BIOME;                               /* eaten bare */
    }
    P.lifeMap[i] = 0;
}
