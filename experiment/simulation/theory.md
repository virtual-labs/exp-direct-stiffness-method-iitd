# Simulation Theory: Symmetry-Modified Moment Distribution

This simulation analyzes a symmetric fixed-base, non-sway portal frame: columns AB and CD are 5 m long with inertia `2I`; beam BC is 4 m long with inertia `I` and carries a full-span `20 kN/m` UDL. Joints B and C are rigid, supports A and D are fixed, and the material is uniform.

Use anticlockwise-positive member-end moments. The beam fixed-end actions are `M^F_BC = +wL^2/12 = +26.67 kN·m` and `M^F_CB = -26.67 kN·m`; the unloaded column FEMs are zero.

## Stiffness and symmetry

Symmetry with no sidesway gives `theta_C = -theta_B`. For beam BC, the slope-deflection rotational term at B is `(4EI_b/L)theta_B + (2EI_b/L)theta_C`, which reduces to `(2EI_b/L)theta_B`. Thus **only the beam branch BC is modified**:

- Column BA, far end A fixed: ordinary `K_BA = 4EI_c/L_AB = 4E(2I)/5 = 1.60EI`.
- Beam BC, crossing the symmetry line: `K'_BC = 2EI_b/L_BC = 2E(I)/4 = 0.50EI`.
- Joint total: `Σk_B = 2.10EI`.
- `DF_BA = 1.60/2.10 = 0.7619`; `DF'_BC = 0.50/2.10 = 0.2381`.

The half-frame distribution balances B only; C is reflected from symmetry. The BC symmetry-line branch has no separate carry-over (`COF = 0`) because its opposite-end rotational response is already included in `K'_BC`. The columns remain ordinary fixed-far-end members and retain carry-over factor `0.5` to their bases. This is not the hinged-far-end `3EI/L` case.

## B balance and final moments

At B, `ΣM_B = M^F_BA + M^F_BC = +26.67 kN·m`. Distribute `-ΣM_B`:

`D_BA = -26.67(0.7619) = -20.32 kN·m`

`D_BC = -26.67(0.2381) = -6.35 kN·m`

Column carry-over is `M_AB = 0.5D_BA = -10.16 kN·m`; beam carry-over to the symmetry line is zero. Reflecting to C gives `D_CB = +6.35`, `D_CD = +20.32`, and `M_DC = +10.16 kN·m`.

| Member end | Final moment (kN·m) |
|---|---:|
| AB | -10.16 |
| BA | -20.32 |
| BC | +20.32 |
| CB | -20.32 |
| CD | +20.32 |
| DC | +10.16 |

Check `M_BA + M_BC = 0` and `M_CB + M_CD = 0`. Support reactions are `V_A = V_D = wL/2 = 40 kN` upward and horizontal magnitude `H = (|M_AB| + |M_BA|)/5 = 6.10 kN`, with opposing horizontal directions. The beam BMD is parabolic with a midspan moment of approximately `+19.68 kN·m`; the column BMDs are linear.

The half-frame reduction is valid only for the symmetric geometry, stiffness, loading, supports, and restrained sidesway shown here. For other models, solve the complete frame with its actual joint rotations and member-end conditions.

## References

- Terje Haukaas, University of British Columbia, [Moment Distribution Method](https://civil-terje.sites.olt.ubc.ca/files/2019/06/Moment-Distribution-Method.pdf).
- [Moment Distribution for Frames](https://www.indiaconcivilengineering.com/book/structural-analysis/ch04-displacement-methods/4-4-moment-distribution-for-frames/), symmetric-frame and symmetry-axis stiffness discussion.
- Felix Udoeyo, [Moment Distribution Method of Analysis of Structures](https://eng.libretexts.org/Bookshelves/Civil_Engineering/Structural_Analysis_%28Udoeyo%29/01%3A_Chapters/1.12%3A_Moment_Distribution_Method_of_Analysis_of_Structures), standard member stiffness discussion.

## Procedure at a glance (9 simulation steps)

1. Inspect the frame (non-sway, `theta_C = -theta_B`).
2. Confirm frame data.
3. Fixed-end moments: `+/-26.67 kN·m` on BC.
4. Stiffness and distribution factors: `K_BA = 1.60EI`, `K'_BC = 0.50EI`, `DF_BA = 0.7619`, `DF'_BC = 0.2381`.
5. Balance joint B: `D_BA = -20.32`, `D_BC = -6.35 kN·m`.
6. Carry-over and reflection: column COF 0.5, modified-beam COF 0.
7. Final end moments and joint-equilibrium check.
8. Reactions: `V = 40 kN`, `H = 6.10 kN`, column axial compression 40 kN.
9. SFD and BMD (single step with a switch): beam shear `+40` to `-40 kN`, columns `6.10 kN`; beam end `-20.32`, midspan `+19.68`, contraflexure at `0.60 m` and `3.40 m` from B; column zero `1.67 m` above the base.
