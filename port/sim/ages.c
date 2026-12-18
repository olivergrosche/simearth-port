/* The schedule of the five ages. One call of sim_step() = one step of the original. */
#include "sim.h"
#include <string.h>

/* Mars or Venus has become habitable: the game goes on as a normal civilization */
void check_terraform_done(void)
{
    if (P.timeScale != AGE_TERRAFORM || P.bioMass <= 25000 || P.population <= 1000) return;
    if (P.scenario == SC_MARS) msg(MSG_STORY, 13000, 0x2a, 0);
    else if (P.scenario == SC_VENUS) msg(MSG_STORY, 13000, 0x30, 0);
    P.timeScale = P.techLevel < 4 ? AGE_CIVILIZATION : AGE_TECHNOLOGY;
    P.scenario = 1;
    P.terraforming = 0;
    set_history(-1, 0);
}

void sim_hints(void)
{
    int hint = 0;
    check_terraform_done();
    P.hintTick++;
    if (P.timeScale == AGE_GEOLOGIC) return;
    if (P.timeScale == AGE_EVOLUTION) {
        switch (P.hintTick & 7) {
        case 1: if (P.eventCount[EV_HURRICANE] > 2) hint = 1; break;
        case 2: if (P.eventCount[EV_METEOR] > 3) hint = 2; break;
        case 3: if ((int16_t)P.history[6 * 32 + 31] > 200) hint = 3; break;             /* heat */
        case 4: if ((int16_t)(P.history[11 * 32 + 31] * 4) < (int16_t)(P.history[11 * 32 + 28] * 3)) hint = 4; break;  /* mass extinction */
        }
    } else if (P.timeScale < AGE_DAISYWORLD) {
        int few = P.exodus || P.population < 40;
        switch (P.hintTick & 15) {
        case 0: if (P.eventCount[EV_ATOMIC] > 0) hint = 16; break;
        case 1: if (!few && P.civHealth < 300) hint = 17; break;
        case 2: if (!few && P.civPeace < 90) hint = 18; break;
        case 3: if (!few && mul32(T.tTechCost[P.medianTech], 3) / 4 > P.invest[1]) hint = 19; break;
        case 4: if (!few && P.civArt == 0) hint = 20; break;
        case 5: if (!few && P.civGrowth > 8) hint = 21; break;
        case 6: if (mul32(P.fossilUse, 45) > P.fossilFuel) hint = 13; break;
        case 7: if (mul32(P.nuclearUse, 45) > P.atomicFuel) hint = 12; break;
        case 8: if (P.eventCount[EV_SMOG] > 10) hint = 22; break;
        case 9: if (P.eventCount[EV_RADIATION] > 10 && P.atm[DUST] > 5000) hint = 11; break;
        }
    }
    show_hint(hint);
}

/* warm water breeds hurricanes */
static void maybe_storm(int rarity)
{
    if (rnd(rarity) != 0) return;
    int x = rnd(64), y = rnd(32);
    if (P.seaTemp[CC(x, y)] > 160) start_event(x * 2, y * 2, EV_HURRICANE);
}

static void shuffle_sequences(void)
{
    P.lifeSeq = (int16_t)(P.lifeSeq + rnd(64));
    P.biomeSeq = (int16_t)(P.biomeSeq + rnd(64));
}

/* 7.5 million years per step, cycle of 20 */
void age_geologic(void)
{
    advance_date(7500000);
    int k = P.simTick % 20;
    if (k < 0) ;
    else if (k <= 16 && !(k & 1)) geology_step(++P.geoTick);
    else if (k < 16) geologic_life_scan(k >> 1 & 1);
    else if (k == 17) geologic_climate();
    else if (k == 18) wind_step();
    else if (k == 19) {
        current_step();
        mark_all_dirty();
    }
    if (P.eukaryotesArrived) to_evolution_age(P.eukaryoteX, P.eukaryoteY);
}

/* 250,000 years per step, cycle of 18 */
void age_evolution(void)
{
    advance_date(250000);
    switch (P.simTick % 18) {
    case 0: geology_step(++P.geoTick); break;
    case 1: case 6: case 10: case 14: solar_heat_simple(); break;
    case 2: case 11: biome_life_scan(0, 0); break;
    case 3: wind_step(); break;
    case 4: current_step(); break;
    case 5: case 13: biome_life_scan(1, 1); break;
    case 7: case 15: biome_life_scan(1, 0); break;
    case 8: case 16: sea_heats_air(); break;
    case 9: case 17: biome_life_scan(0, 1); gas_cycle(); break;
    case 12: rain_step(); break;
    }
    maybe_storm(P.pCloudForm);
    if (P.sapientClass && P.timeScale < AGE_CIVILIZATION) to_civilization_age(P.sapientX, P.sapientY);
    if ((P.simTick % 18 == 9 || P.simTick % 18 == 17) && P.firstBest == 0 && P.bioMass <= P.lifeCount[1] * 5) back_to_geologic_age();
    shuffle_sequences();
}

static void civ_tile(int x, int y)
{
    civ_step(x, y);
    count_terraformer(P.tileMap[TI(x, y)]);
}

/* a quarter of the map per step, in changing directions so that nothing drifts */
static void quarter_scan(int k, void (*f)(int x, int y))
{
    switch (k & 3) {
    case 0: for (int x = 0; x < MAP_W; x += 2) for (int y = 0; y < MAP_H; y += 2) f(x, y); break;
    case 1: for (int x = 127; x > 0; x -= 2) for (int y = 63; y > 0; y -= 2) f(x, y); break;
    case 2: for (int y = 0; y < MAP_H; y += 2) for (int x = 127; x > 0; x -= 2) f(x, y); break;
    case 3: for (int y = 63; y > 0; y -= 2) for (int x = 0; x < MAP_W; x += 2) f(x, y); break;
    }
}

static void human_age_scan(int x0, int y0)
{
    int bare = P.biomeCount[0];
    biome_life_scan(x0, y0);
    P.biomeCount[0] = bare;                                     /* these ages do not count bare rock and water */
}

static void human_age(int offset, void (*heat)(void))
{
    int k = P.simTick & 3;
    if (k == 0) civ_economy();
    quarter_scan(k, civ_tile);
    if (k == 3) P.civReportDirty = 1;
    P.civSeq = (int16_t)(P.civSeq + rnd(16));

    k = P.simTick & 15;
    int c = k - offset;                                         /* climate on the odd (civilization) or even (technology) steps */
    if (c >= 0 && !(c & 1)) switch (c >> 1) {
        case 0: wind_step(); current_step(); break;
        case 4: rain_step(); break;
        case 2: case 6: sea_heats_air(); break;
        default: heat();
    }
    c = k - (offset ? 0 : 3);
    if (c == 0) human_age_scan(0, 0);
    else if (c == 4) human_age_scan(1, 1);
    else if (c == 8) human_age_scan(1, 0);
    else if (c == 12) { human_age_scan(0, 1); gas_cycle(); }
    maybe_storm(P.pCloudForm * (offset ? 2 : 4));
    shuffle_sequences();
}

/* 10 years per step, cycle of 16 */
void age_civilization(void)
{
    advance_date(10);
    human_age(1, solar_heat_simple);
}

/* a tenth of a year per step; also the terraforming of Mars and Venus */
void age_technology(void)
{
    advance_date(0);
    human_age(0, solar_heat_full);
}

static void daisy_tile(int x, int y)
{
    int i = TI(x, y);
    if (P.tileMap[i] & T_OCEAN) { P.lifeMap[i] = 0; return; }
    if (P.lifeMap[i]) daisy_critters(x, y);
    else {
        int b = daisy_for_tile(x, y);
        if (b >= 0) P.biomeCount[b]++;
        P.tileMap[i] = (P.tileMap[i] & ~T_BIOME) | b << 5;
    }
    P.daisyLand++;
}

void age_daisyworld(void)
{
    advance_date(250000);
    if (P.simTick & 1) daisy_climate();
    quarter_scan(P.simTick, daisy_tile);
    if ((P.simTick & 3) == 3) {
        P.reportDirty = 1;
        P.daisyBare = (int16_t)P.biomeCount[0];
        int32_t sum = 1;
        P.bioMass = 0;
        P.majorDaisy = 1;
        for (int i = 1; i < 8; i++) {
            sum += P.biomeCount[i];
            P.bioMass += mul32(P.biomeCount[i], i);
            if (P.biomeCount[i] > P.biomeCount[P.majorDaisy]) P.majorDaisy = i;
        }
        for (int i = 0; i < 8; i++) {
            int32_t *h = &P.biomeHistory[i * 5];
            memmove(h + 1, h, 4 * sizeof *h);
            h[0] = mul32(P.biomeCount[i], 100) / sum;
            P.biomeCount[i] = 0;
        }
        sum = 100;
        P.majorCritter = 0;
        for (int i = 0; i < 16; i++) {
            sum += P.lifeCount[i];
            if (P.lifeCount[i] > P.lifeCount[P.majorCritter]) P.majorCritter = i;
        }
        for (int i = 0; i < 16; i++) {
            int16_t *h = &P.lifeHistory[i * 5];
            memmove(h + 1, h, 4 * sizeof *h);
            h[0] = (int16_t)(P.lifeCount[i] * 200 / sum);
            P.lifeCount[i] = 0;
        }
        P.animalMass = sum - 100;
        P.landArea = P.daisyLand;
        P.daisyLand = 0;
    }
    shuffle_sequences();
}

void sim_step(void)
{
    P.simTick++;
    sim_hints();
    switch (P.timeScale) {
    case AGE_GEOLOGIC: age_geologic(); break;
    case AGE_EVOLUTION: age_evolution(); break;
    case AGE_CIVILIZATION: age_civilization(); break;
    case AGE_TECHNOLOGY:
    case AGE_TERRAFORM: age_technology(); break;
    case AGE_DAISYWORLD: age_daisyworld(); break;
    }
}

/* one pass of the original 55 ms timer at full speed */
void sim_timer_tick(void)
{
    if (P.timeScale != AGE_OVER) {
        sim_step();
        /* the player's energy: what was spent flows back, faster with higher technology */
        if (P.techLevel >= P.omegaUsed) P.omegaUsed = 0;
        else if (P.omegaUsed <= P.omegaMax) P.omegaUsed -= P.techLevel + 1;
    }
    do_events();
}
