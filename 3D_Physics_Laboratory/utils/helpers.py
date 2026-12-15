"""
Shared VPython scene management, 3D geometry helpers, lighting, and HCI input
validation utilities for the 3D Physics Laboratory.
"""

from typing import Optional, Tuple


# Consistent HTML/CSS styling tokens embedded inside VPython caption panels
# to ensure clean readability, high contrast, and HCI visual consistency.
UI_STYLES = """
<style>
  .lab-shell {
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    max-width: 1080px;
    margin: 10px 0;
    color: #0f172a;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    padding: 16px 20px;
    line-height: 1.5;
  }
  .lab-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid #e2e8f0;
    padding-bottom: 10px;
    margin-bottom: 14px;
  }
  .lab-title {
    font-size: 20px;
    font-weight: 700;
    color: #0f172a;
    margin: 0;
  }
  .lab-subtitle {
    font-size: 13px;
    color: #475569;
    margin: 2px 0 0 0;
  }
  .lab-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
    gap: 14px;
    margin-top: 10px;
  }
  .lab-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 14px;
  }
  .lab-card h4 {
    margin: 0 0 6px 0;
    font-size: 14px;
    font-weight: 600;
    color: #1e293b;
  }
  .lab-metrics {
    font-family: 'Consolas', 'Courier New', monospace;
    font-size: 13px;
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 10px 12px;
    color: #0f172a;
  }
  .lab-error {
    color: #b91c1c;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 6px;
    padding: 6px 10px;
    font-size: 13px;
    font-weight: 600;
    margin: 6px 0;
  }
  .lab-note {
    font-size: 13px;
    color: #334155;
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    border-radius: 6px;
    padding: 10px 12px;
    margin-top: 8px;
  }
</style>
"""


def validate_float(
    raw_value: object,
    min_val: float,
    max_val: float,
    field_name: str,
) -> Tuple[bool, Optional[float], str]:
    """
    Validate numeric user input safely for HCI error prevention.

    Returns:
        (is_valid, parsed_value_or_None, error_message)
    """
    try:
        parsed = float(str(raw_value).strip())
    except (ValueError, TypeError):
        return (
            False,
            None,
            f"Invalid input for {field_name}: please enter a valid number.",
        )

    if parsed != parsed:  # NaN guard
        return (
            False,
            None,
            f"Invalid input for {field_name}: value cannot be NaN.",
        )

    if parsed < min_val or parsed > max_val:
        return (
            False,
            None,
            f"{field_name} must be between {min_val:g} and {max_val:g}.",
        )

    return True, parsed, ""


def clear_scene(scene) -> None:
    """
    Completely reset a VPython canvas between screens/experiments so that
    objects, lights, and HTML UI controls from one experiment never interfere
    with another.
    """
    for obj in list(scene.objects):
        obj.visible = False
        try:
            obj.delete()
        except Exception:
            pass

    for light in list(scene.lights):
        try:
            light.visible = False
        except Exception:
            pass

    scene.lights = []
    scene.title = ""
    scene.caption = ""
    scene.autoscale = False
    scene.userzoom = True
    scene.userspin = True
    scene.userpan = True


def setup_lab_lighting(scene) -> None:
    """
    Configure three-point studio lighting (key, fill, rim) and ambient tone
    in VPython to demonstrate Computer Graphics illumination and shading.
    """
    from vpython import color, distant_light, vector

    scene.ambient = color.gray(0.32)

    # Warm key light from upper front-right
    distant_light(
        canvas=scene,
        direction=vector(0.6, 0.85, 0.5),
        color=vector(1.0, 0.97, 0.92),
    )
    # Cool fill light from upper left
    distant_light(
        canvas=scene,
        direction=vector(-0.7, 0.4, 0.35),
        color=vector(0.45, 0.55, 0.72),
    )
    # Subtle rear rim light for depth separation
    distant_light(
        canvas=scene,
        direction=vector(0.0, 0.35, -0.9),
        color=vector(0.38, 0.42, 0.5),
    )


def create_coordinate_axes(scene, length: float = 4.0, origin=None) -> list:
    """
    Build color-coded 3D coordinate axes (+X Red, +Y Green, +Z Blue)
    with VPython arrows and labels.
    """
    from vpython import arrow, color, label, vector

    if origin is None:
        origin = vector(0, 0, 0)

    shaft = max(0.03, length * 0.015)
    objects = []

    x_axis = arrow(
        canvas=scene,
        pos=origin,
        axis=vector(length, 0, 0),
        shaftwidth=shaft,
        color=vector(0.88, 0.25, 0.25),
    )
    y_axis = arrow(
        canvas=scene,
        pos=origin,
        axis=vector(0, length, 0),
        shaftwidth=shaft,
        color=vector(0.16, 0.72, 0.42),
    )
    z_axis = arrow(
        canvas=scene,
        pos=origin,
        axis=vector(0, 0, length),
        shaftwidth=shaft,
        color=vector(0.22, 0.52, 0.92),
    )

    lx = label(
        canvas=scene,
        pos=origin + vector(length + 0.35, 0, 0),
        text="+X",
        box=False,
        opacity=0,
        color=color.red,
        height=12,
    )
    ly = label(
        canvas=scene,
        pos=origin + vector(0, length + 0.35, 0),
        text="+Y",
        box=False,
        opacity=0,
        color=color.green,
        height=12,
    )
    lz = label(
        canvas=scene,
        pos=origin + vector(0, 0, length + 0.35),
        text="+Z",
        box=False,
        opacity=0,
        color=color.cyan,
        height=12,
    )

    objects.extend([x_axis, y_axis, z_axis, lx, ly, lz])
    return objects


def create_grid_floor(
    scene,
    width: float = 40.0,
    depth: float = 16.0,
    step: float = 2.0,
    y_level: float = 0.0,
    center_x: float = 0.0,
    center_z: float = 0.0,
) -> list:
    """
    Build a calibrated laboratory floor slab with reference grid lines.
    """
    from vpython import box, curve, vector

    created = []
    slab_thickness = 0.25
    floor = box(
        canvas=scene,
        pos=vector(center_x, y_level - slab_thickness / 2.0, center_z),
        size=vector(width, slab_thickness, depth),
        color=vector(0.17, 0.21, 0.28),
    )
    created.append(floor)

    half_w = width / 2.0
    half_d = depth / 2.0
    line_y = y_level + 0.01
    grid_color = vector(0.32, 0.39, 0.49)

    x = center_x - half_w
    while x <= center_x + half_w + 1e-6:
        line = curve(
            canvas=scene,
            pos=[
                vector(x, line_y, center_z - half_d),
                vector(x, line_y, center_z + half_d),
            ],
            radius=0.012,
            color=grid_color,
        )
        created.append(line)
        x += step

    z = center_z - half_d
    while z <= center_z + half_d + 1e-6:
        line = curve(
            canvas=scene,
            pos=[
                vector(center_x - half_w, line_y, z),
                vector(center_x + half_w, line_y, z),
            ],
            radius=0.012,
            color=grid_color,
        )
        created.append(line)
        z += step

    return created
