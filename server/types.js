//@ts-check

/**
 * @typedef {import("node:net").Socket} WebSocket
 */

/**
 * @typedef {Object} Vec3
 * @property {number} x
 * @property {number} y
 * @property {number} z
 */

/**
 * @typedef {string} ID
 */

/**
 * @typedef {Object} Player
 * @property {ID} id
 * @property {number} hp
 * @property {"red" | "blue"} team
 * @property {boolean} crouch
 * @property {boolean} dead
 * @property {Vec3} pos
 * @property {Vec3} rot
 * @property {{ walking: boolean, hit: boolean }} animation
 */

/**
 * @typedef {Object} PlayerInput
 * @property {Record<string, 0 | 1>} key
 * @property {{ left_click: boolean, right_click: boolean }} mouse
 */

/**
 * @typedef {Object} PlayerState
 * @property {number} break_time
 * @property {number} break_gem_time
 * @property {number} place_time
 * @property {number} attack_time
 * @property {Vec3} velocity
 * @property {number} velocity_y
 * @property {number} super_break_time
 * @property {number} died_time
 * @property {number} bomb_time
 */

/**
 * @typedef {Object} Block
 * @property {number} type
 * @property {number} stage
 */

export { };
