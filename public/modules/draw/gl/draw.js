import {
    vertex_shader_source,
    fragment_shader_source,
    get_attribute_locations,
    get_attribute_strides,
    get_uniform_locations
} from "./shader.js";

import {
    create_shader,
    create_program,
    create_vbo,
    create_ibo,
    create_texture,
    set_attribute
} from "./gl_functions.js";
