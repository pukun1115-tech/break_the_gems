import {
    create_vbo,
    create_ibo,
    set_attribute
} from "./gl_functions.js";
import { Mat4 } from "./matrix.js";

/** @import { ID } from "../../types.js" */

const m_matrix = Mat4.identity(Mat4.create());
const mvp_matrix = Mat4.identity(Mat4.create());

/**
 * @param {WebGLRenderingContext} gl
 * @param {Record} attribute_locations
 * @param {Record} attribute_strides
 * @param {Record} uniform_locations
 * @param {WebGLTexture} player_texture
 * @param {*} players
 * @param {ID} id
 * @param {Map<id, number | -1>} animation_time
 */
export function draw_players(
    gl,
    attribute_locations,
    attribute_strides,
    uniform_locations,
    player_texture,
    players,
    id,
    animation_time
) {
    gl.bindTexture(gl.TEXTURE_2D, player_texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);

    //set_attribute();
}
