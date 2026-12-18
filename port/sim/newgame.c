/* New planets, the scenarios, and the transitions between the ages. */
#include "sim.h"
#include <string.h>

/* ---- transitions ---- */

void to_evolution_age(int x, int y)
{
    msg(MSG_CENTER, x, y, 0);
    msg(MSG_STORY, 13001, 0xc, 0);
    P.simTick = -1;
    P.timeScale = AGE_EVOLUTION;
    msg(MSG_AGE, AGE_EVOLUTION, 0, 0);
    set_history(-1, 0);
}

void to_civilization_age(int x, int y)
{
    msg(MSG_CENTER, x, y, 0);
    place_city(x, y, P.sapientClass == 15 ? 4 : 1);             /* machines start with industry */
    msg(MSG_STORY, 13002, 0x12, 0);
    msg(MSG_CLASS_APPEARED, P.sapientClass, 1, 0);
    init_civ(P.sapientClass);
    P.civTiles[1] = 2;
    P.population = 1;
    P.simTick = -1;
    P.timeScale = AGE_CIVILIZATION;
    msg(MSG_AGE, AGE_CIVILIZATION, 0, 0);
    set_history(-1, 0);
}

void to_technology_age(int x, int y)
{
    P.timeScale = AGE_TECHNOLOGY;
    P.civTiles[4] = 2;
    msg(MSG_CENTER, x, y, 0);
    msg(MSG_STORY, 13003, 0x18, 0);
    set_history(-1, 0);
}

/* all higher life has died out */
void back_to_geologic_age(void)
{
    msg(MSG_ALERT, 6, 0, 0);
    P.timeScale = AGE_GEOLOGIC;
    for (int i = 0; i < 8; i++) P.civTiles[i] = 0;
    P.eukaryotesArrived = 0;
    for (int i = 0; i < MAP_W * MAP_H; i++)
        if (P.lifeMap[i] > 0x19) P.lifeMap[i] = 0x19;
    msg(MSG_AGE, AGE_GEOLOGIC, 0, 0);
    set_history(-1, 0);
}

/* ---- maps from the game files ---- */

/* 128 x 32 bytes, two tiles per byte, altitude in steps of two */
void load_scenario_map(void)
{
    int size = 0, id = T.tScenarioMap[P.scenario];
    const uint8_t *d = id && sim_res ? sim_res(9, id, &size) : 0;
    if (!d || size < 4096) return;
    for (int x = 0; x < MAP_W; x++)
        for (int y = 0; y < 32; y++) {
            uint8_t b = d[x * 32 + y];
            uint16_t *t = &P.tileMap[TI(x, y * 2)];
            t[0] = b & 0xf0 ? (t[0] & ~T_ALT) | (b >> 4) * 2 : (t[0] & 0xffe2) | 2;
            t[1] = b & 0x0f ? (t[1] & ~T_ALT) | (b & 15) * 2 : (t[1] & 0xffe2) | 2;
        }
    erosion_step();
}

void load_earth_magma(void)
{
    int size = 0;
    const uint8_t *d = sim_res ? sim_res(9, 0x4bc, &size) : 0;
    if (d && size >= 2048) memcpy(P.magmaMap, d, 2048);
}

void place_earth_cities(void)
{
    for (int i = 57; i >= 0; i--) place_city(T.tCityX[i], T.tCityY[i], T.tCityType[i]);
}

/* ---- a new planet ---- */

/* classes: bit set of animal classes; terrain > 0 random, < 0 from the scenario map; fossil/atomic in thousands */
void new_planet(uint16_t classes, int sapient, int gas_set, int terrain, int sea_mode, int fossil, int atomic,
                int life, int biomes, int magma, int cities)
{
    static const int8_t sea[6] = { 0, 0, 0, 8, 5, 3 };
    P.simTick = 0;
    memset(P.lifeMap, 0, sizeof P.lifeMap);
    memset(P.tileMap, 0, sizeof P.tileMap);
    memset(P.tileScratch, 0, sizeof P.tileScratch);
    memset(P.scratch, 0, sizeof P.scratch);
    memset(P.magmaMap, 0, sizeof P.magmaMap);
    memset(P.eventMap, 0, sizeof P.eventMap);
    memset(P.seaCurrent, 0, sizeof P.seaCurrent);
    memset(P.windMap, 0, sizeof P.windMap);
    mark_all_dirty();
    clear_history();
    clear_ocean_history();
    if (terrain > 0) generate_terrain(terrain);
    if (terrain < 0) load_scenario_map();
    P.avgAltitude = 0;
    average_altitude();
    P.iceLevel = sea_mode == 1 ? -15 : 0;
    P.seaOffset = sea_mode < 2 ? rnd(7) : sea_mode == 2 ? -2 - P.avgAltitude : sea[sea_mode];
    set_sea_level();
    if (magma) magma_generate();

    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < 16; y++) {
            int n = CC(x, y), s = CC(x, 31 - y);
            int warm = P.scenario == SC_MARS ? 0 : P.scenario == SC_VENUS ? 240 : y * 10 + 40;
            P.airTemp[n] = P.airTemp[s] = P.seaTemp[n] = P.seaTemp[s] = warm;
            P.rainMap[n] = P.rainMap[s] = y * 10;
        }
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < CO_H; y++)
            if (!(P.tileMap[TI(x * 2, y * 2)] & T_OCEAN)) {
                P.seaTemp[CC(x, y)] = 0;
                P.rainMap[CC(x, y)] >>= 1;
            }
    P.co2Shortage = 25;
    if (biomes) {
        for (int x = 0; x < MAP_W; x++)
            for (int y = 0; y < MAP_H; y++) {
                int b = biome_for_new_tile(x, y);
                P.tileMap[TI(x, y)] = (P.tileMap[TI(x, y)] & ~T_BIOME) | b << 5;
            }
        for (int x = 0; x < MAP_W; x++)
            for (int y = 0; y < MAP_H; y++) {
                int b = biome_for_tile(x, y);
                P.tileMap[TI(x, y)] = (P.tileMap[TI(x, y)] & ~T_BIOME) | b << 5;
            }
    }
    if (life && classes)
        for (int i = 0; i < MAP_W * MAP_H; i++)
            if (rnd(4) == 0 && P.tileMap[i] & (T_BIOME | T_OCEAN)) {
                int cls;
                do cls = rnd(16); while (!(classes >> cls & 1));
                if (T.tHabitat[cls * 8 + (P.tileMap[i] >> 5 & 7)]) P.lifeMap[i] = rnd(12) + cls * 16;
            }
    P.lifeStarted = life;
    P.eukaryotesArrived = life;

    P.atmTotal = 0;
    for (int i = 0; i < 6; i++) {
        P.atm[i] = T.tStartGas[gas_set * 6 + i] * (rnd(7) + 7) * 100;
        P.atmTotal += P.atm[i];
    }
    for (int i = 0; i < 16; i++) {
        P.classSeen[i] = classes >> i & 1;
        P.lifeCount[i] = P.lifeBestShown[i] = 0;
    }
    memset(P.lifeHistory, 0, sizeof P.lifeHistory);
    memset(P.civTiles, 0, sizeof P.civTiles);
    memset(P.terraCount, 0, sizeof P.terraCount);
    memset(P.biomeCount, 0, sizeof P.biomeCount);
    memset(P.biomeHistory, 0, sizeof P.biomeHistory);
    P.population = 0;
    P.sapientClass = sapient;
    if (sapient) {
        P.civTiles[1] = 2;
        P.population = 1;
        init_civ(sapient);
    }
    P.medianTech = P.techLevel = sapient != 0;
    if (cities)
        for (int x = 0; x < MAP_W; x++)
            for (int y = 0; y < MAP_H; y++)
                if (rnd(16) == 0 && T.tHabitat[sapient * 8 + (P.tileMap[TI(x, y)] >> 5 & 7)]) place_city(x, y, rnd(3) + 1);
    memset(P.earthMap, 0, sizeof P.earthMap);
    P.worldWar = P.nuclearWar = P.exodus = 0;
    P.fossilFuel = fossil * 1000;
    P.atomicFuel = atomic * 1000;
    P.lifeSurvival = 1000;
    P.majorDaisy = 1;
    P.cntPollution = P.cntPlague = P.cntWar = 0;
    P.avgPollution = P.avgPlague = P.avgWar = 0;
    P.majorCritter = 0;
    P.daisyBare = 0;
}

/* ---- random planet, one start for each age ---- */

void begin_geologic_game(void)
{
    set_date(0, 0);
    new_planet(0, 0, 1, 12, 1, 0, 0, 0, 0, 0, 0);
    uint8_t sounds = P.eventSounds;
    P.eventSounds = 0;
    for (int i = 0; i < 64; i++) random_meteor();               /* the great bombardment */
    P.eventSounds = sounds;
    P.atm[DUST] /= 2;
    P.atmTotal += P.atm[DUST];
    msg(MSG_AGE, AGE_GEOLOGIC, 0, 0);
    msg(MSG_STORY, 13000, 0, 0);
}

void begin_evolution_game(void)
{
    int x = 0, y = 0;
    set_date(3900, 0);
    new_planet(3, 0, 2, 20, 0, 0, 75, 1, 0, 1, 0);
    for (int i = 0; i < 20; i++) {
        x = rnd(127);
        y = rnd(63);
        if (P.tileMap[TI(x, y)] & T_OCEAN) P.lifeMap[TI(x, y)] = 0x20;
    }
    msg(MSG_CENTER, x, y, 0);
    msg(MSG_AGE, AGE_EVOLUTION, 0, 0);
    msg(MSG_STORY, 13001, 0xc, 0);
}

static void found_cities(int tech)
{
    int x, y;
    do {
        x = rnd(128);
        y = rnd(64);
    } while (P.biomeCityMax[P.tileMap[TI(x, y)] >> 5 & 7] < 1);
    place_city(x, y, tech);
    msg(MSG_CENTER, x, y, 0);
    for (int i = 0; i < 4; i++) {
        int a = rnd(8), b = rnd(8);
        place_city((x + a - 4) & 127, (y + b - 4) & 63, tech);
    }
    P.techLevel = tech;
}

void begin_civilization_game(void)
{
    set_date(4500, 0);
    new_planet(0x7fff, 13, 3, 22, 0, 100, 100, 1, 1, 1, 0);
    found_cities(1);
    msg(MSG_AGE, AGE_CIVILIZATION, 0, 0);
    msg(MSG_STORY, 13002, 0x12, 0);
}

void begin_technology_game(void)
{
    set_date(4500, 0);
    new_planet(0x7fff, 13, 3, 22, 0, 100, 100, 1, 1, 1, 1);
    found_cities(4);
    msg(MSG_AGE, AGE_TECHNOLOGY, 0, 0);
    msg(MSG_STORY, 13003, 0x18, 0);
}

/* ---- game start from the menu; level 0 experiment, 1 easy, 2 average, 3 hard ---- */

void new_game(int scenario, int age, int level)
{
    int16_t *s = P.sliders;
    P.scenario = scenario;
    P.omegaUsed = 0;
    P.autoLife = level != 3;
    P.earthDrift = 0;
    P.terraforming = 0;
    P.gameLevel = level;
    P.omegaMax = level == 0 ? -1 : level == 1 ? 5000 : 2000;
    if (scenario == SC_MARS || scenario == SC_VENUS) {
        P.autoLife = 0;
        P.terraforming = 1;
    }
    init_sliders(level);
    switch (scenario) {
    case SC_AQUARIUM: s[0] = 0; s[12] = 2; break;
    case SC_MARS: s[0] = 0; s[1] = 1; s[10] = 1; s[12] = 1; s[14] = 10; break;
    case SC_VENUS: s[0] = 2; s[2] = 15; s[10] = 12; break;
    }
    apply_sliders();
    switch (scenario) {
    case SC_RANDOM:
        P.timeScale = age;
        if (age == AGE_GEOLOGIC) begin_geologic_game();
        else if (age == AGE_EVOLUTION) begin_evolution_game();
        else if (age == AGE_CIVILIZATION) begin_civilization_game();
        else if (age == AGE_TECHNOLOGY) begin_technology_game();
        break;
    case SC_AQUARIUM:
        set_date(3000, 0);
        new_planet(0x3f, 0, 5, -1, 3, 10, 10, 1, 1, 0, 0);
        P.lifeSurvival = 2;
        P.timeScale = AGE_EVOLUTION;
        break;
    case SC_STAG:
        set_date(4200, 0);
        new_planet(0x7fff, 13, 3, -1, 5, 100, 100, 1, 1, 1, 0);
        for (int i = 0; i < 20; i++) {
            int y = rnd(20) + 33;
            place_city(rnd(20) + 102, y, 1);
        }
        P.civTiles[1] = 5;
        P.timeScale = AGE_CIVILIZATION;
        break;
    case SC_CAMBRIAN:
        begin_evolution_game();
        P.earthDrift = 1;
        earth_drift_init();
        P.timeScale = AGE_EVOLUTION;
        break;
    case SC_EARTH:
        set_date(4500, 1990);
        new_planet(0x377f, 13, 3, -1, 4, 100, 100, 1, 1, 1, 1);
        P.classSeen[7] = P.classSeen[11] = P.classSeen[14] = 1;
        place_earth_cities();
        earth_history();
        load_earth_magma();
        P.timeScale = AGE_TECHNOLOGY;
        break;
    case SC_MARS:
    case SC_VENUS:
        set_date(0, 0);
        if (scenario == SC_MARS) new_planet(0xffff, 13, 4, -1, 2, 0, 250, 0, 0, 0, 0);
        else new_planet(0xffff, 13, 6, -1, 2, 40, 200, 0, 0, 0, 0);
        P.population = 0;
        P.civTiles[1] = 0;
        P.timeScale = AGE_TERRAFORM;
        break;
    case SC_DAISY:
        set_date(0, 0);
        new_planet(0xffff, 0, 2, 20, 0, 5, 0, 0, 0, 0, 0);
        P.seaLevel -= 5;
        P.seaOffset = P.seaLevel - P.iceLevel - P.avgAltitude;
        set_sea_level();
        P.timeScale = AGE_DAISYWORLD;
        break;
    }
    msg(MSG_AGE, P.timeScale, 0, 0);
    set_history(-1, 0);
    advance_date(0);
}
