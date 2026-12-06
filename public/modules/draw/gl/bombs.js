//@ts-check

import { set_attribute } from "./gl_functions.js";
import { Mat4 } from "./matrix.js";
import { cube_mesh_index_count } from "./cube_mesh.js";

/** @import { Vec3 } from "../../types.js" */

const m_matrix = Mat4.identity(Mat4.create());
const mvp_matrix = Mat4.identity(Mat4.create());

/**
 * @param {WebGLRenderingContext} gl
 * @param {Record<string, number>} attribute_locations
 * @param {Record<string, number>} attribute_strides
 * @param {Record<string, number>} uniform_locations
 * @param {WebGLTexture} block_texture
 * @param {Record<string, WebGLBuffer>} webgl_buffer_objects
 * @param {Float32Array} v_matrix
 * @param {Float32Array} p_matrix
 * @param {Array<{ pos: Vec3, placed_time: number }>} bombs
 * @param {number} now
 */
export function draw_bombs(
    gl,
    attribute_locations,
    attribute_strides,
    uniform_locations,
    block_texture,
    webgl_buffer_objects,
    v_matrix,
    p_matrix,
    bombs,
    now
) {
    const {
        cube_ibo,
        cube_position_vbo,
        cube_color_vbo_white,
        cube_stage_vbo_4,
        cube_stage_vbo_8,
        bomb_texture_coord_vbo
    } = webgl_buffer_objects;

    gl.bindTexture(gl.TEXTURE_2D, block_texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);

    set_attribute(gl, {
        "position": cube_position_vbo,
        "color": cube_color_vbo_white,
        "texture_coord": bomb_texture_coord_vbo
    }, attribute_locations, attribute_strides);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cube_ibo);

    for (const b of bombs) {
        if (((now - b.placed_time) % 60) > 30) {
            set_attribute(gl, {
                "stage": cube_stage_vbo_8
            }, attribute_locations, attribute_strides);
        } else {
            set_attribute(gl, {
                "stage": cube_stage_vbo_4
            }, attribute_locations, attribute_strides);
        }

        Mat4.identity(m_matrix);
        Mat4.translate(m_matrix, m_matrix, b.pos.x, b.pos.y, b.pos.z);

        Mat4.multiply(mvp_matrix, p_matrix, v_matrix);
        Mat4.multiply(mvp_matrix, mvp_matrix, m_matrix);

        gl.uniformMatrix4fv(uniform_locations["mvp_matrix"], false, mvp_matrix);
        gl.drawElements(gl.TRIANGLES, cube_mesh_index_count, gl.UNSIGNED_SHORT, 0);
    }
}
