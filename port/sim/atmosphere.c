/* Gaia's gas budget: nitrogen, oxygen, dust, water vapour, carbon dioxide, methane. */
#include "sim.h"
#include <string.h>

/* piecewise linear compression of a gas amount for the report graphs (the original uses doubles here).
 * Product and sum are separate statements so that no compiler fuses them (ARM would round differently). */
int32_t gas_to_graph(int32_t g)
{
    double v, base;
    if (g > 20000) { v = g * 0.3125; base = 75000.0; }
    else if (g > 4000) { v = g * 1.5625; base = 50000.0; }
    else if (g > 500) { v = g * 7.1428; base = 25000.0; }
    else return mul32(g, 50);
    v += base;
    return (int32_t)v;
}

void ignite_fires_n(int n)
{
    for (; n > 0; n--) {
        int x = rnd(128), y = rnd(64);
        if (1 << (P.tileMap[TI(x, y)] >> 5 & 7) & 0xf4) start_event(x, y, EV_FIRE);     /* anything that burns */
    }
}

void update_atmosphere(void)
{
    P.atmTotal = P.atm[N2] + 1;
    for (int i = 1; i < 6; i++) {
        if (P.atm[i] < 0) P.atm[i] = 0;
        else {
            P.atmTotal += P.atm[i];
            P.atm[i] = (int32_t)(P.atm[i] * 0.95);              /* everything but nitrogen leaks away */
        }
    }
    P.co2Shortage = P.atm[CO2] < 700 ? (int16_t)(mul32(P.atm[CO2] - 700, 40) / 700) : 0;
    P.co2Shortage += (int16_t)(P.terraCount[4] * 25);

    int32_t o2 = mul32(P.atm[O2], 100) / P.atmTotal;
    if (o2 > 20) {                                              /* too much oxygen: wildfires */
        int k = (int16_t)(o2 - 20);
        ignite_fires_n(1 << (k > 6 ? 6 : k));
    }
    P.lifeSurvival = (int16_t)(mul32(P.atm[DUST], -250) / P.atmTotal + o2);
    if (P.lifeSurvival < 1) P.lifeSurvival = 1;
    set_history(15, gas_to_graph(P.atm[CO2]));
    set_history(16, gas_to_graph(P.atm[O2]));
    set_history(17, gas_to_graph(P.atm[CH4]));
}

/* cold tiles decide about ice ages: the ice binds or releases one step of sea level */
void update_ice_age(void)
{
    if (P.timeScale <= AGE_GEOLOGIC) return;
    if (P.coldTiles < 0x100 && P.iceLevel < 1) {
        P.iceLevel = 1;
        set_sea_level();
        if (P.timeScale > AGE_EVOLUTION && P.autoLife) show_hint(15);
    }
    if (P.coldTiles > 0x400 && P.iceLevel > -1) {
        P.iceLevel = -1;
        set_sea_level();
        if (P.timeScale > AGE_EVOLUTION && P.autoLife) show_hint(14);
    }
    if (P.coldTiles > 0x200 && P.coldTiles < 0x300 && P.iceLevel) {
        P.iceLevel = 0;
        set_sea_level();
    }
    P.coldTiles = 0;
}

static int16_t avg2(int16_t a, int16_t b) { return (int16_t)(a + b) / 2; }

/* once per cycle: rank the species, balance the gases, write the graphs, reset the counters */
void gas_cycle(void)
{
    P.reportDirty = 1;
    for (int i = 0; i < 15; i++)
        if (P.lifeCount[i] && !P.classSeen[i]) {
            P.classSeen[i] = 1;
            msg(MSG_CLASS_APPEARED, i, 0, 0);
        }

    P.thirdBest = P.secondBest = P.firstBest = 0;
    P.thirdClass = P.secondClass = P.firstClass = 0;
    for (int i = 2; i < 16; i++)
        if (P.firstBest < P.lifeBest[i]) { P.firstBest = P.lifeBest[i]; P.firstClass = i; }
    for (int i = 2; i < 16; i++)
        if (P.secondBest < P.lifeBest[i] && i != P.firstClass) { P.secondBest = P.lifeBest[i]; P.secondClass = i; }
    for (int i = 2; i < 16; i++)
        if (P.thirdBest < P.lifeBest[i] && i != P.firstClass && i != P.secondClass) { P.thirdBest = P.lifeBest[i]; P.thirdClass = i; }

    P.avgPlague = avg2(P.cntPlague, P.avgPlague);
    P.avgPollution = avg2(P.cntPollution, P.avgPollution);
    P.avgWar = avg2(P.cntWar, P.avgWar);
    set_history(1, P.avgWar);
    set_history(2, P.avgPlague);
    set_history(3, P.avgPollution);
    P.cntPollution = P.cntPlague = P.cntWar = 0;

    P.animalMass = 0;
    for (int i = 2; i < 15; i++) P.animalMass += P.lifeCount[i];
    set_history(11, P.animalMass);
    P.bioMass = mul32(P.biomeCount[6], 17) + P.biomeCount[7] * 4 + mul32(P.biomeCount[5] * 2 + P.lifeCount[1] + P.biomeCount[2], 5) +
                P.biomeCount[4];
    set_history(10, P.bioMass);
    set_history(6, P.airTempSum);
    set_history(4, P.seaTempSum);
    set_history(7, P.rainSum);
    set_history(12, P.fossilFuel);
    set_history(13, P.atomicFuel);
    set_history(9, P.population);
    set_history(14, P.food);

    /* methane burns with oxygen to carbon dioxide and water */
    int32_t burn = P.atm[CH4] * 2 < P.atm[O2] ? P.atm[CH4] : P.atm[O2] / 2;
    int32_t absorb = mul32(P.pCO2Absorb, P.bioMass);
    P.atm[N2] += mul32(P.terraCount[3], 100);
    P.atm[O2] += absorb / 16 + (mul32(P.terraCount[2], 250) - burn) * 2 - P.animalMass;
    P.atm[DUST] = (int32_t)(P.atm[DUST] * 0.95);
    P.atm[H2O] += burn * 2;
    int32_t co2 = mul32(P.terraCount[5] - P.terraCount[2], 500) + absorb / -24 + mul32(P.pErosion, P.landArea) / 8 + P.animalMass + P.pollution;
    co2 = burn + co2 / 2 + P.atm[CO2];
    if (co2 < 0) co2 = 0;
    P.atm[CO2] = (co2 + P.atm[CO2]) / 2;
    P.atm[CH4] += P.lifeCount[0] / 5 - burn;
    update_atmosphere();
    update_ice_age();

    int32_t sum = 1;
    int16_t best = 0;
    P.majorBiome = 0;
    for (int i = 1; i < 8; i++) {
        sum += P.biomeCount[i];
        if (P.biomeCount[i] > best) { best = (int16_t)P.biomeCount[i]; P.majorBiome = i; }
    }
    for (int i = 0; i < 8; i++) {
        int32_t *h = &P.biomeHistory[i * 5];
        memmove(h + 1, h, 4 * sizeof *h);
        h[0] = mul32(P.biomeCount[i], 100) / sum;
        P.biomeCount[i] = P.terraCount[i] = 0;
    }
    sum = P.lifeCount[15] + P.lifeCount[1] + P.lifeCount[0] + P.animalMass;
    if (sum < 200) sum = 200;
    for (int i = 0; i < 16; i++) {
        int16_t *h = &P.lifeHistory[i * 5];
        memmove(h + 1, h, 4 * sizeof *h);
        h[0] = (int16_t)(P.lifeCount[i] * 200 / sum);
        P.lifeBestShown[i] = P.lifeBest[i];
        P.lifeCount[i] = P.lifeBest[i] = 0;
    }
}
