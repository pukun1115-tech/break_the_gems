import { set_attribute } from "./gl_functions.js";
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
 * @param {Record<string, WebGLBuffer>} webgl_buffer_objects
 * @param {Array<*>} players
 * @param {ID} id
 * @param {Map<id, number | -1>} animation_time
 */
export function draw_players(
    gl,
    attribute_locations,
    attribute_strides,
    uniform_locations,
    player_texture,
    webgl_buffer_objects,
    players,
    id,
    animation_time
) {
    const {
        cube_ibo,
        cube_position_vbo,
        cube_color_vbo_white,
        cube_stage_vbo_8,
        player_head_texture_coord_vbo,
        player_body_texture_coord_red_vbo,
        player_body_texture_coord_blue_vbo,
        player_arm_texture_coord_red_vbo,
        player_arm_texture_coord_blue_vbo,
        player_leg_texture_coord_red_vbo,
        player_leg_texture_coord_blue_vbo,
    } = webgl_buffer_objects;
    
    gl.bindTexture(gl.TEXTURE_2D, player_texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);

    //set_attribute();
}
