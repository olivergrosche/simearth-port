/* What the player can do to the planet (from the edit window of the original). */
#include "sim.h"

/* the energy budget; omegaUsed counts what has been spent, omegaMax -1 = unlimited */
int spend(int cost)
{
    if (P.omegaUsed <= P.omegaMax && P.omegaUsed + cost > P.omegaMax) return 0;
    P.omegaUsed += cost;
    return 1;
}

void raise_land(int x, int y)
{
    uint16_t *t = &P.tileMap[TI(x, y)];
    P.lifeMap[TI(x, y)] = 0;
    *t &= T_OCEAN | T_ALT;
    int h = (*t & T_ALT) + 1;
    if (h > 31) return;
    *t = (*t & ~T_ALT) | h;
    if (h > P.seaLevel) *t &= ~T_OCEAN;
}

void lower_land(int x, int y)
{
    uint16_t *t = &P.tileMap[TI(x, y)];
    P.lifeMap[TI(x, y)] = 0;
    *t &= T_OCEAN | T_ALT;
    int h = (*t & T_ALT) - 1;
    if (h < 2) return;
    *t = (*t & ~T_ALT) | h;
    if (h <= P.seaLevel) *t |= T_OCEAN;
}

/* item 0-13 animal classes, 14-20 cities of technology 1-7, 21-25 terraformers, 26 monolith, 27 ice meteor */
int item_cost(int item)
{
    if (item < 14) return (item + 1) * 35;
    if (item < 21) return (item - 13) * 500;
    return item == 26 ? 2500 : 500;
}

int place_item(int item, int x, int y)
{
    uint16_t *t = &P.tileMap[TI(x, y)];
    uint8_t *l = &P.lifeMap[TI(x, y)];
    int age = P.timeScale, hum = *t >> 8 & 0x3f;
    if ((item > 1 && item < 14 && age < 2) || (item > 13 && item < 17 && (age < 3 || P.sapientClass == 15)) ||
        (item > 16 && item < 21 && age < 4) || (item > 13 && item < 21 && age == 5)) return TOOL_WRONG_AGE;
    if (item == 26 && ((age == 1 && !*l) || (age == 2 && *l < 0x20) || (age == 3 && (!hum || hum > 0x1f)) ||
                       ((age == 4 || age == 6) && (hum < 0x0e || hum > 0x1f)) || age == 5)) return TOOL_NO_MONOLITH;
    if (item > 20 && item < 26 && *t & T_OCEAN) return TOOL_NOT_IN_OCEAN;
    if (!spend(item_cost(item))) return TOOL_NO_ENERGY;
    if (item == 27) {                                           /* ice: one more step of sea level */
        start_event(x, y, EV_METEOR);
        P.seaOffset++;
        set_sea_level();
    } else if (item == 26) {                                    /* 2001: a leap with a chance of one half */
        if (rnd(2) != 0) return TOOL_NO_EFFECT;
        if (age == 1) *l = 0x20;
        else if (age == 2) P.sapientClass = *l >> 4;
        else if (age == 3) *t = (*t & 0xd3ff) | 0x5300;
        else if (age == 4) trigger_exodus();
    } else if (item > 20) *t = (*t & ~T_HUMAN) | (item + 12) << 8 | T_TRAVEL;
    else if (item == 20) *t = (*t & 0xddff) | 0x5d00;
    else if (item > 13) {
        *t = (*t & ~T_HUMAN) | (item - 13) << 10;
        city_site_ok(x, y, item - 13);
    } else {
        *l = item == 0 ? 1 : item << 4;
        if (item < 2 && !P.lifeStarted) {
            P.lifeStarted = 1;
            msg(MSG_STORY, 13005, 6, 0);
        }
    }
    return TOOL_OK;
}

/* one puff of the altitude tool; scatters a little around the finger */
int shape_land(int x, int y, int up)
{
    if (!spend(50)) return TOOL_NO_ENERGY;
    int nx = (rnd_min2_signed(4) + x) & 127, ny = rnd_min2_signed(4) + y;
    if (ny >= 0 && ny < 64) { if (up) raise_land(nx, ny); else lower_land(nx, ny); }
    P.currentsDirty = 1;
    return TOOL_OK;
}

int paint_biome(int x, int y, int b)
{
    uint16_t *t = &P.tileMap[TI(x, y)];
    if ((b > 1 && *t & T_OCEAN) || (*t >> 5 & 7) == b) return TOOL_OK;
    if (!spend(50)) return TOOL_NO_ENERGY;
    *t = (*t & ~T_BIOME) | b << 5;
    return TOOL_OK;
}

int trigger_event(int x, int y, int type, int dir)
{
    if (!spend(50)) return TOOL_NO_ENERGY;
    if (type == EV_QUAKE) start_earthquake(x, y, dir);
    else start_event(x, y, type);
    return TOOL_OK;
}

/* picks up what is uppermost (human, animal, biome) and puts it down elsewhere; the rest of the two tiles stays */
int move_item(int x, int y, int nx, int ny)
{
    uint16_t *t = &P.tileMap[TI(x, y)], *u = &P.tileMap[TI(nx & 127, ny)];
    uint8_t *l = &P.lifeMap[TI(x, y)];
    int hum = *t >> 8 & 0x3f, b = *t >> 5 & 7, life = *l;
    if (!spend(30)) return TOOL_NO_ENERGY;
    if (ny < 0 || ny > 63 || (!hum && !life && !b)) return TOOL_OK;
    if (hum) { *t &= 0x80ff; *u = (*u & ~T_HUMAN) | hum << 8; }
    else if (life) { *l = 0; P.lifeMap[TI(nx & 127, ny)] = life; }
    else { *t &= 0xff1f; *u = (*u & ~T_BIOME) | b << 5; }
    return TOOL_OK;
}

/* wipes out one animal class (costs nothing, Gaia complains) */
void extinguish_class(int c)
{
    if (c < 14) for (int i = 0; i < 128 * 64; i++) if (P.lifeMap[i] >> 4 == c) P.lifeMap[i] = 0;
}

/* moving a slider: one step 30, further 150; only civilization can be steered while terraforming */
int move_slider(int i, int v)
{
    int d = v - P.sliders[i];
    if (P.terraforming && i < 30) return TOOL_WRONG_AGE;
    if (!d || v < 0 || v > 15) return TOOL_OK;
    if (!spend(d == 1 || d == -1 ? 30 : 150)) return TOOL_NO_ENERGY;
    P.sliders[i] = v;
    apply_sliders();
    return TOOL_OK;
}
