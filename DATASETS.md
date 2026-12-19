# Dataset use and provenance

## MFGNet-Gear

Source: https://huggingface.co/datasets/rsmei/MFGNet-Gear
Licence: CC BY 4.0. Attribution: Mei et al., *Deep learning of 3D point clouds for detecting geometric defects in gears*, Manufacturing Letters 41, 2024.

Run `python scripts/download_mfgnet.py` to retrieve three actual PLY meshes for each of G0, P0, W0 and R0. The downloaded files are kept in `data/raw/mfgnet_gear` and excluded from Git. Run `python scripts/render_mfgnet.py` to create clearly labelled orthographic previews. Run `python scripts/evaluate_gear_defects.py` to inspect mesh geometry and record a tiny exploratory classification run in `data/evaluation.json`. The model uses vertex count, face count, dimensions and coordinate variation. This is synthetic 3D testing on one design, with two samples per class for training and one for testing. It does not estimate performance on helicopter photographs.

## Gear Inspection Dataset

Index: https://github.com/Charmve/Surface-Defect-Detection#18the-gear-inspection-dataset
Original distribution: http://www.aiinnovation.com.cn/#/dataDetail?id=34
Mirror: https://drive.google.com/file/d/1CZo-Ab5BXkTjV-b1-NIFzYMjfJQMl4nG/view

The original archive includes 2,000 images, 28,575 COCO annotations and a participant agreement restricting use to non-commercial research or teaching. `python scripts/download_gid.py` uses HTTP byte ranges to extract 15 actual images, the annotation file and the licence document without downloading the 1.3 GB archive. The sample is excluded from Git. `python scripts/evaluate_gid.py` trains an experimental image-level classifier on nine images, checks three validation images and records predictions for three held-out images. The original category IDs are `hp_cm`, `hp_cd` and `kp`; they are not remapped to unsupported physical defect names. The tiny result is shown in `data/evaluation.json` and the developer dashboard. It does not validate helicopter maintenance photographs or commercial use.

## Public maintenance references

MD Helicopters' public specification describes inspection areas and scheduled intervals for one model. It was consulted for structure only: https://www.mdhelicopters.com/wp-content/uploads/2023/04/MD_500E_Product_Spec.pdf

All seeded aircraft, schedules and tasks are fictional demonstration records. They require replacement with the operator's approved maintenance programme and authorised checklist source before operational use.
