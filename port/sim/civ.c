/* Cities and civilization. Tile: bits 8-9 size, 10-12 technology (1 stone .. 7 nanotech).
 * Energy sources (pWork): bio, solar/wind, hydro/geo, fossil, nuclear. Investments: philosophy, science, agriculture, medicine, art. */
#include "sim.h"

static int size_limit(uint16_t t) { return P.biomeCityMax[t >> 5 & 7]; }

/* how well the sapient class copes with each biome */
void init_civ(int cls)
{
    for (int b = 0; b < 8; b++) {
        int m = T.tHabitat[cls * 8 + b] / 3;
        P.biomeCityMax[b] = m > 3 ? 3 : m;
    }
    P.pollution = 0;
    P.civHealth = 0x400;
    P.civGrowth = 4;
    P.civTruce = 16;
    P.civPeace = 0x200;
    P.sapientIcon = cls * 16 + 0x16f;
}

/* a traveller settles here if the land is free: claims the surroundings */
int city_site_ok(int x, int y, int tech)
{
    uint16_t *t = &P.tileMap[TI(x, y)];
    int m = size_limit(*t);
    if (m < 1 || *t & T_TRAVEL || ((*t & T_ALT) - P.seaLevel > 12 && m < 2)) return 0;
    for (int a = 0; a < 9; a++)
        for (int b = 0; b < 9; b++)
            if (tech <= T.tCitySite[a * 9 + b]) P.tileMap[TI((x + a - 4) & 127, (y + b - 4) & 63)] |= T_TRAVEL;
    *t = (*t & ~T_HUMAN) | (uint8_t)(tech * 4 + 1) << 8;
    return 1;
}

/* grows or shrinks a city towards what the biome can feed; land without food turns to desert */
int city_adjust(int x, int y)
{
    uint16_t *t = &P.tileMap[TI(x, y)];
    int hi = *t >> 8, size = hi & 3, m = size_limit(*t);
    if ((*t & T_ALT) - P.seaLevel > 12) m--;
    if (m > 3) m = 3;
    if (size == m) return 0;
    if (m < 1) {
        m = 0;
        if (!(*t & T_OCEAN)) *t = (*t & ~T_BIOME) | 0x60;
        *t &= ~T_TRAVEL;
    }
    *t = (*t & ~T_HUMAN) | (uint8_t)(size < m ? (hi & 0x1f) + 1 : (hi & 0x1c) + m) << 8;
    return 1;
}

void place_city(int x, int y, int tech)
{
    uint16_t *t = &P.tileMap[TI(x, y)];
    *t = (uint16_t)((*t & ~T_HUMAN) | tech << 10);
    if (city_site_ok(x, y, tech)) {
        city_adjust(x, y);
        city_adjust(x, y);
    }
    P.civSeq = 0;
    P.population = 1;
}

/* people move on; higher technology displaces lower. From bronze age on they cross deep water. */
int civ_spread(int x, int y, int city)
{
    int nx, ny;
    P.civSeq++;
    if (!hop(P.civSeq, x, y, &nx, &ny)) return 0;
    uint16_t *t = &P.tileMap[TI(nx, ny)];
    int there = *t >> 8 & 0x3f;
    if (there && city > there) {
        *t = (*t & ~T_TECH) | city << 8;
        return 1;
    }
    if (there && city < there) return 0;
    if (P.seaLevel - (*t & T_ALT) >= 3 && city < 8) return 0;
    *t = (*t & ~T_HUMAN) | city << 8;
    return 1;
}

void trigger_exodus(void)
{
    msg(MSG_STORY, 13004, 0x1e, 0);
    P.exodus = 1;
}

void civ_step(int x, int y)
{
    uint16_t *t = &P.tileMap[TI(x, y)];
    int hi = *t >> 8, city = hi & 0x3f, tech = hi >> 2 & 7;
    if (!city || hi & 0x20) return;
    P.civTiles[tech] += (hi & 3) + 1;
    if (P.exodus && rnd(8) == 0) { start_event(x, y, EV_10); return; }  /* lifts off */
    if (rnd(P.civPeace) == 0) { start_event(x, y, EV_WAR); return; }
    if (rnd(P.civHealth) == 0) { start_event(x, y, EV_PLAGUE); return; }
    if (tech == 4) {                                            /* industrial age: oil wars and smog */
        if (P.worldWar && rnd(P.civTruce) == 0) { start_event(x, y, EV_WAR); return; }
        if (rnd(32) == 0) start_event(x, y, *t & T_OCEAN ? EV_9 : EV_SMOG);
    } else if (tech == 5) {                                     /* atomic age */
        if (P.nuclearWar && rnd(P.civTruce) == 0) { start_event(x, y, hi & 3 ? EV_ATOMIC : EV_WAR); return; }
    } else if (tech == 7) {
        if (!P.exodus && rnd(100) == 0 && P.invest[1] > T.tTechCost[7]) trigger_exodus();
        return;
    }
    if (!(hi & 3)) {                                            /* travellers */
        int moved;
        if (rnd(4) == 0) {
            if (city_site_ok(x, y, tech)) return;
            moved = rnd(2);
        } else moved = civ_spread(x, y, city);
        if (moved) *t &= ~T_HUMAN;
        return;
    }
    if (rnd(500) == 0 && P.invest[1] > T.tTechCost[tech]) {     /* technology advances */
        *t = (uint16_t)((*t & ~T_HUMAN) | (city + 4) << 8);
        if (!P.civTiles[tech + 1]) {
            msg(MSG_TECH_REACHED, city + 4, 0, 0);
            msg(MSG_CENTER, x, y, 0);
        }
        if (P.timeScale == AGE_CIVILIZATION && tech == 3) to_technology_age(x, y);
        return;
    }
    if (rnd(P.civGrowth) == 0 && !city_adjust(x, y)) civ_spread(x, y, hi & 0x1c);
}

/* A fuel is fought over when the reserves drop below 30 cycles of demand, until they are back at 45. */
static void fuel(uint8_t *war, int32_t *use, int32_t *stock, int32_t users, int kind)
{
    if (!*war && mul32(*use, 30) > *stock) {
        *war = 1;
        if (mul32(users, 5) > P.population) msg(MSG_CIV_EVENT, kind, 1, 0);
    } else if (*war && mul32(*use, 45) < *stock) {
        *war = 0;
        if (mul32(users, 5) > P.population) msg(MSG_CIV_EVENT, kind, 0, 0);
    }
    if (*war) *use = *stock / 30;
    *stock -= *use;
}

/* every fourth step: energy from work, investments, food, health, peace */
void civ_economy(void)
{
    P.medianTech = P.techLevel = 1;
    P.nuclearUse = P.fossilUse = 0;
    for (int j = 0; j < 5; j++) P.energyPool[j] = 0;
    for (int i = 1; i < 8; i++) {
        if (P.civTiles[P.medianTech] < P.civTiles[i]) P.medianTech = i;
        for (int j = 0; j < 5; j++)
            P.energyPool[j] += mul32((int16_t)(T.tWorkEff[i * 5 + j] * P.pWork[j]), P.civTiles[i]) / 50;
        if (i > 1) P.fossilUse += mul32(P.pWork[3], P.civTiles[i]) / 50;
        if (i > 3) P.nuclearUse += mul32(P.pWork[4], P.civTiles[i]) / 50;
    }
    fuel(&P.worldWar, &P.fossilUse, &P.fossilFuel, P.civTiles[4], 0);
    fuel(&P.nuclearWar, &P.nuclearUse, &P.atomicFuel, P.civTiles[5], 1);
    P.pollution = P.energyPool[0] / 5 + P.energyPool[3];
    int32_t total = 0;
    for (int j = 0; j < 5; j++) total += P.energyPool[j];
    for (int j = 0; j < 5; j++) P.invest[j] = mul32(P.invest[j], 4) / 5 + 1 + mul32(P.pInvest[j], total) / 1000;

    P.population = P.civPool = 0;
    for (int i = 1; i < 8; i++) {
        if (P.civTiles[i] <= 1) { P.civTiles[i] = 0; continue; }
        P.civPool += mul32(P.civTiles[i], i);
        P.population += P.civTiles[i];
        P.techLevel = i;
        P.civTiles[i] = 1;
    }

    if (P.scenario < SC_MARS) {
        if (P.population == 0) {                                /* nobody left: back to evolution */
            msg(MSG_ALERT, P.exodus ? 3 : 4, 0, 0);
            P.timeScale = AGE_EVOLUTION;
            msg(MSG_MOOD, 4, 1, 0);
            for (int i = 0; i < 8; i++) P.civTiles[i] = 0;
            for (int i = 0; i < MAP_W * MAP_H; i++) P.tileMap[i] &= 0x80ff;
            P.worldWar = P.nuclearWar = P.exodus = 0;
            P.sapientClass = P.techLevel = 0;
            P.fossilUse = P.nuclearUse = 0;
            msg(MSG_AGE, AGE_EVOLUTION, 0, 0);
            set_history(-1, 0);
            return;
        }
        if (P.timeScale > AGE_CIVILIZATION && !P.exodus && P.techLevel < 4) {
            P.timeScale = AGE_CIVILIZATION;                     /* back to the dark ages */
            msg(MSG_ALERT, 5, 0, 0);
            P.worldWar = P.nuclearWar = P.exodus = 0;
            set_history(-1, 0);
            return;
        }
    } else if (P.population == 0) return;

    int32_t waste = P.eventCount[EV_RADIATION] * 100 / P.landArea + 2;  /* contaminated land costs food and health */
    P.food = mul32(P.invest[2], 2) / waste;
    P.civPeace = (int16_t)(mul32(P.invest[0], 65) / P.population) + 1;
    P.civTruce = P.civPeace / 16 + 1;
    P.civGrowth = (int16_t)(mul32(P.population, 8) / (P.food + 1)) + 1;
    P.civHealth = (int16_t)(mul32(mul32(P.invest[3], 2) / waste, 200) / P.population) + 1;
    int32_t work = 1;
    for (int j = 0; j < 5; j++) work += P.pWork[j];
    int art = (int16_t)(mul32(P.invest[4], 35) / mul32(P.population, work));
    P.civArt = art > 8 ? 8 : art;
}
