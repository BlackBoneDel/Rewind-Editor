"""Experimento: añade solo metadatos TFLite, no integra ni redistribuye pesos.

Requiere tflite-support==0.4.4. El modelo de entrada debe ser el archivo
original exacto del paquete @mediapipe/selfie_segmentation indicado en docs.
"""
import hashlib
import sys
from pathlib import Path

import numpy as np

from tensorflow_lite_support.metadata import schema_py_generated as schema
from tflite_support.metadata_writers import image_segmenter

EXPECTED = '8d13b7fae74af625c641226813616a2117bd6bca19eb3b75574621fc08557f27'
if len(sys.argv) != 3:
    raise SystemExit('Uso: annotate-selfie-model.py original.tflite salida.tflite')
source, destination = map(Path, sys.argv[1:])
if source.resolve() == destination.resolve():
    raise SystemExit('La salida no puede sobrescribir el modelo original.')
original = source.read_bytes()
if hashlib.sha256(original).hexdigest() != EXPECTED:
    raise SystemExit('La huella no coincide con el modelo examinado.')
writer = image_segmenter.MetadataWriter.create_for_inference(
    bytearray(original), input_norm_mean=[0.0], input_norm_std=[255.0], label_file_paths=[]
)
annotated = bytes(writer.populate())
old = schema.Model.GetRootAsModel(bytearray(original), 0)
new = schema.Model.GetRootAsModel(bytearray(annotated), 0)
if (old.Version(), old.SubgraphsLength(), old.OperatorCodesLength()) != (new.Version(), new.SubgraphsLength(), new.OperatorCodesLength()):
    raise RuntimeError('El modelo generado cambió los recuentos estructurales.')
# Compara el grafo desempaquetado, incluidas opciones, tensores y códigos de
# operación; omite únicamente los buffers (se comparan abajo) y el metadato nuevo.
def normalized(value):
    if isinstance(value, np.ndarray):
        return (value.dtype.str, value.shape, value.tobytes())
    if isinstance(value, (list, tuple)):
        return tuple(normalized(item) for item in value)
    if hasattr(value, '__dict__'):
        return (type(value).__name__, tuple((key, normalized(item)) for key, item in vars(value).items()))
    return value

old_tree, new_tree = schema.ModelT.InitFromObj(old), schema.ModelT.InitFromObj(new)
if old_tree.metadata or not new_tree.metadata or len(new_tree.metadata) != 1 or new_tree.metadata[0].name != b'TFLITE_METADATA' or new_tree.metadata[0].buffer != old.BuffersLength():
    raise RuntimeError('Los metadatos generados no coinciden con lo esperado.')
for field in ('version', 'operatorCodes', 'subgraphs', 'description', 'metadataBuffer', 'signatureDefs'):
    if normalized(getattr(old_tree, field)) != normalized(getattr(new_tree, field)):
        raise RuntimeError(f'El campo {field} del modelo cambió.')
if new.BuffersLength() < old.BuffersLength():
    raise RuntimeError('El modelo generado perdió buffers.')
for i in range(old.BuffersLength()):
    a, b = old.Buffers(i), new.Buffers(i)
    if a.DataLength() != b.DataLength() or (a.DataLength() and a.DataAsNumpy().tobytes() != b.DataAsNumpy().tobytes()):
        raise RuntimeError(f'El buffer {i} cambió.')
destination.write_bytes(annotated)
print(f'SHA-256 salida: {hashlib.sha256(annotated).hexdigest()}')
print(f'Grafo y {old.BuffersLength()} buffers originales comparados.')
