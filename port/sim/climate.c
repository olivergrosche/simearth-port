/* Sunlight, air and sea temperature, wind, ocean currents, rain (64 x 32 maps, temperature = value/4 - 17.5 C). */
#include "sim.h"
#include <string.h>

static int clamp(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }

/* biome/ocean of the tile in the corner of a coarse cell */
static uint16_t cell_tile(int x, int y) { return P.tileMap[TI(x * 2, y * 2)]; }

void diffuse_sea_temp(void)
{
    for (int i = 0; i < CO_W * CO_H; i++) {
        P.scratch[i] = clamp(P.scratch[i] - 30, 0, 255);
        P.seaTemp[i] = clamp(P.seaTemp[i] - 10, 0, 255);
    }
}

/* four-neighbour smoothing of scratch into airTemp; rows wrap pole to pole like the original */
static int32_t smooth_air(void)
{
    const uint8_t *s = P.scratch;
    int32_t sum = 0;
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < CO_H; y++) {
            int n = (s[CC((x - 1) & 63, y)] + s[CC(x, (y - 1) & 31)] + s[CC((x + 1) & 63, y)] + s[CC(x, (y + 1) & 31)]) >> 2;
            int v = (s[CC(x, y)] + n) >> 1;
            P.airTemp[CC(x, y)] = v;
            sum += v;
        }
    return sum;
}

void diffuse_air_temp(void)
{
    P.airHeatAcc += smooth_air();
    for (int i = 0; i < CO_W * CO_H; i++) P.seaHeatAcc += P.seaTemp[i];
}

/* average air temperature above 40 C: the oceans boil off */
void boil_oceans(void)
{
    if (P.seaOffset <= -2 - P.avgAltitude) return;
    memset(P.rainMap, 255, sizeof P.rainMap);
    P.seaOffset--;
    set_sea_level();
    if (P.seaLevel > 1) msg(MSG_ALERT, 1, 0, 0);
}

static int greenhouse(void)
{
    int32_t co2 = P.atm[CO2] > 3000 ? 3000 : P.atm[CO2];
    return (int16_t)mul32(P.pGreenhouse, co2 / 500);
}

/* new temperature of one cell from incoming heat */
static void heat_cell(int x, int y, int heat, const int16_t *albedo, int warm)
{
    int i = CC(x, y);
    uint16_t t = cell_tile(x, y);
    int shift = P.rainMap[i] < P.pCloudAlbedo * 16 ? 1 : albedo[t >> 5 & 7];
    int loss = (P.airTemp[i] >> 2) - warm;
    int v = P.airTemp[i] - (loss < 0 ? 0 : loss) + ((heat < 0 ? 0 : heat) >> shift);
    if (t & T_OCEAN) {                                          /* exchange with the sea */
        int sea = P.seaTemp[i];
        switch (P.pAirSea) {
        case 0: v = (v * 3 + sea) >> 2; break;
        case 1: case 2: v = (v + sea) >> 1; break;
        case 3: v = (sea * 3 + v) >> 2; break;
        }
    }
    P.scratch[i] = clamp(v, 0, 240);
}

static void finish_heat(void)
{
    if (P.pSolar == 0) diffuse_sea_temp();
    diffuse_air_temp();
    P.airHeatAcc >>= 11;
    P.airTempSum = P.airHeatAcc;
    P.seaHeatAcc >>= 11;
    P.seaTempSum = P.seaHeatAcc;
    if (P.airTempSum > 230) boil_oceans();
    P.dirty[DIRTY_SEATEMP] = P.dirty[DIRTY_AIRTEMP] = 1;
}

/* evolution and civilization age: no seasons, the sun grows with age */
void solar_heat_simple(void)
{
    int warm = greenhouse(), age = (int16_t)(P.millionYears >> 10);
    P.airHeatAcc = P.seaHeatAcc = 0;
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < CO_H; y++) heat_cell(x, y, T.tSunA[y] * 4 + (P.pSolar - 5) * 4 + age, T.tAlbedoA, warm);
    finish_heat();
}

/* technology age: seasons, the sun's latitude swings by the axial tilt */
void solar_heat_full(void)
{
    int step = (P.pAxialTilt >> 2) + 1;
    if (P.seasonBack) {
        P.seasonPos += step;
        if (P.seasonPos > P.pAxialTilt) P.seasonBack = 0;
    } else {
        P.seasonPos -= step;
        if (P.seasonPos < -P.pAxialTilt) P.seasonBack = 1;
    }
    int warm = greenhouse();
    P.airHeatAcc = P.seaHeatAcc = 0;
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < CO_H; y++) heat_cell(x, y, T.tSunSeason[32 + P.seasonPos + y] * 4 + (P.pSolar - 4) * 4, T.tAlbedoB, warm);
    finish_heat();
}

/* geologic age: temperature and rain depend on latitude and age only */
void geologic_climate(void)
{
    int32_t airSum = 0, wetSum = 0;
    int warm = (int16_t)((P.millionYears + (int16_t)((P.pSolar + P.pGreenhouse) * 1000)) >> 7);
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < 16; y++) {
            int n = CC(x, y), s = CC(x, 31 - y);
            int v = clamp(T.tGeoAir[y] + warm - 100, 0, 255);
            P.airTemp[n] = P.airTemp[s] = P.seaTemp[n] = P.seaTemp[s] = v;
            airSum += v;
            v = clamp(T.tGeoSea[y] + (P.pRainfall - 8) * 8, 0, 255);
            P.rainMap[n] = P.rainMap[s] = v;
            wetSum += v;
        }
    P.airTempSum = airSum >> 10;
    P.seaTempSum = P.airTempSum;
    P.rainSum = wetSum >> 10;
}

/* sea follows air in steps of one degree; the wind carries air temperature to the next cell */
void sea_heats_air(void)
{
    for (int i = 0; i < CO_W * CO_H; i++) {
        int y = i & 31;
        /* sic: the southern half looks at the tile one column further east */
        if (!(P.tileMap[(i >> 5) * 128 + y * 2 + (y & 16) * 4] & T_OCEAN)) P.seaTemp[i] = 0;
        else {
            if (P.seaTemp[i] < P.airTemp[i]) P.seaTemp[i] += 4;
            else if (P.seaTemp[i] > 3) P.seaTemp[i] -= 4;
            P.scratch[i] = P.airTemp[i];
        }
    }
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < CO_H; y++) {
            int w = P.windMap[CC(x, y)];
            if (!w) continue;
            if (w > 8) w = 0;
            int nx = T.tFlowX[w] + x, ny = T.tFlowY[w] + y;
            if (ny < 0) { ny = 0; nx += 32; }
            if (ny > 31) { ny = 31; nx += 32; }
            if (nx < 0) nx += 64;
            if (nx > 63) nx -= 64;
            P.scratch[CC(nx, ny)] = P.airTemp[CC(x, y)];
        }
    memcpy(P.airTemp, P.scratch, sizeof P.airTemp);
    P.dirty[DIRTY_SEATEMP] = P.dirty[DIRTY_AIRTEMP] = 1;
}

/* direction (0-8) of the largest value in the 3 x 3 neighbourhood */
static int steepest(const uint8_t *m, int x, int y)
{
    int dir = 0, best = 0;
    for (int d = 0; d < 9; d++) {
        int v = m[CC((T.tFlowX[d] + x) & 63, (T.tFlowY[d] + y) & 31)];
        if (v > best) { best = v; dir = d; }
    }
    return dir;
}

/* every other call: wind blows towards warmth, deflected by the rotation of the planet */
void wind_step(void)
{
    if (++P.windTick > 0x3ff) P.windTick = 0;
    if (P.windTick & 1) return;
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < CO_H; y++) {
            int i = CC(x, y), d;
            if (!P.airTemp[i]) { P.scratch[i] = 0; continue; }
            d = steepest(P.airTemp, x, y);
            P.scratch[i] = (uint8_t)(y < 10 || (y > 15 && y < 26) ? T.tWindL[d] : T.tWindR[d]);
        }
    memcpy(P.windMap, P.scratch, sizeof P.windMap);
    P.dirty[DIRTY_WIND] = 1;
}

static void spread_depth(void)
{
    uint8_t *c = P.currentScratch;
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < CO_H; y++) {
            int sum = 0;
            for (int d = 1; d < 9; d++) sum += c[CC((T.tFlowX[d] + x) & 63, (T.tFlowY[d] + y) & 31)] >> 1;
            P.scratch[CC(x, y)] = (c[CC(x, y)] + sum) >> 3;
        }
    memcpy(c, P.scratch, sizeof P.currentScratch);
}

/* only after the coast has changed: currents run towards deep water */
void current_step(void)
{
    uint8_t *c = P.currentScratch;
    if (!P.currentsDirty) return;
    P.currentsDirty = 0;
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < CO_H; y++) {
            int depth = 1 - ((cell_tile(x, y) & T_ALT) - P.seaLevel);
            c[CC(x, y)] = depth < 1 || y == 15 || y == 16 ? 0 : (uint8_t)(depth << 5);
        }
    spread_depth();
    spread_depth();
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < CO_H; y++)
            if (c[CC(x, y)]) {
                int d = steepest(c, x, y);
                P.scratch[CC(x, y)] = (uint8_t)(y < 16 ? T.tCurL[d] : T.tCurR[d]);
            }
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < CO_H; y++) c[CC(x, y)] = cell_tile(x, y) & T_OCEAN ? P.scratch[CC(x, y)] : 0;
    memcpy(P.seaCurrent, c, sizeof P.seaCurrent);
    P.dirty[DIRTY_CURRENT] = 1;
}

/* clouds load up over warm water and rain out over land, once eastward and once westward */
void rain_step(void)
{
    if (P.pRainfall == 0 || P.pSolar == 0) {
        memset(P.rainMap, 0, sizeof P.rainMap);
        P.rainSum = 0;
    } else {
        int wet = (int16_t)(P.atm[H2O] >> 12);
        if (wet > 4) wet = 4;
        int base = P.pRainfall - 4 - ((int16_t)(P.landArea >> 10) - wet);
        if (base < 0) base = 0;
        for (int y = 0; y < CO_H; y++) {
            int cloud = 0;
            for (int x = 0; x < CO_W; x++) {
                int i = CC(x, y);
                if (P.seaTemp[i] < 21) {
                    P.scratch[i] = (uint8_t)((base + cloud) * 8);
                    if (cloud) cloud--;
                    if (cloud && P.windMap[i] > 5) cloud--;
                } else {
                    P.scratch[i] = (uint8_t)((P.seaTemp[i] + base * 8) >> 1);
                    if (cloud < T.tRainEast[y]) cloud++;
                }
            }
            cloud = 0;
            for (int x = CO_W - 1; x >= 0; x--) {
                int i = CC(x, y);
                if (P.seaTemp[i] < 21) {
                    int v = P.scratch[i] + (base + cloud) * 8;
                    P.scratch[i] = v < 255 ? v : 250;
                    if (cloud) cloud--;
                    if (cloud && P.windMap[i] < 5) cloud--;
                } else if (cloud < T.tRainWest[y]) cloud++;
            }
        }
        int32_t sum = 0;
        for (int i = 0; i < CO_W * CO_H; i++) sum += P.rainMap[i] = P.scratch[i];
        P.rainSum = (int16_t)(sum >> 11);
    }
    P.dirty[DIRTY_RAIN] = 1;
}

/* Daisyworld: the colour of the daisies decides how much sunlight is absorbed */
void daisy_climate(void)
{
    int sun = (P.pSolar - 5) * 4 + (int16_t)(P.millionYears >> 10);
    for (int x = 0; x < CO_W; x++)
        for (int y = 0; y < CO_H; y++) {
            int i = CC(x, y), heat = T.tDaisySun[y] * 8 + sun;
            uint16_t t = cell_tile(x, y);
            if (heat < 0) heat = 0;
            int v = clamp(heat / T.tDaisyAlbedo[t >> 5 & 7] - (P.airTemp[i] >> 2) + P.airTemp[i], 0, 240);
            P.seaTemp[i] = t & T_OCEAN ? v : 0;
            P.scratch[i] = v;
        }
    if (P.pSolar == 0) diffuse_sea_temp();
    int32_t mean = smooth_air() / 2048;
    if (P.simTick % 8 == 1) {
        set_history(6, mean);
        set_history(10, P.bioMass);
        set_history(11, P.animalMass);
    }
    P.dirty[DIRTY_SEATEMP] = P.dirty[DIRTY_AIRTEMP] = P.dirty[DIRTY_RAIN] = 1;
}
