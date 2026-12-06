//@ts-check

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
 * @typedef {Object} Block
 * @property {number} type
 * @property {number} stage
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
 * @typedef {Object} Bomb
 * @property {number} id
 * @property {Vec3} pos
 */

export { };
