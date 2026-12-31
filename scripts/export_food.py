"""Re-export the Food-101 checkpoint with trained weights in evaluation mode.

From project root, place the pinned checkpoint in tmp/food-weights.bin.
Use CPU PyTorch 2.5.1, torchvision 0.20.1, onnx 1.17.0 and onnxruntime.
"""
from hashlib import sha256
from pathlib import Path

import numpy as np
import onnxruntime as ort
import zipfile
import torch
from torchvision.models import mobilenet_v2


def main():
    torch.set_num_threads(1)
    checkpoint = Path("tmp/food-weights.bin")
    expected = "42cd5d9988f0830588b3be5107197c9b622c9b73426377975c07e8b24e346680"
    if sha256(checkpoint.read_bytes()).hexdigest() != expected:
        raise ValueError("Unexpected training checkpoint")
    state = torch.load(checkpoint, map_location="cpu", weights_only=True)["state_dict"]
    model = mobilenet_v2(weights=None, num_classes=101)
    model.load_state_dict({k.removeprefix("module."): v for k, v in state.items()})
    model.eval()
    temp = Path("tmp/food-verified.onnx")
    grey = torch.tensor([(128/255-m)/s for m, s in zip(
        [.485, .456, .406], [.229, .224, .225])]).reshape(1, 3, 1, 1).repeat(1, 1, 224, 224)
    torch.onnx.export(model, grey, temp, input_names=["input"], output_names=["output1"], opset_version=17)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    session = ort.InferenceSession(str(temp), options, providers=["CPUExecutionProvider"])
    tests = [grey, torch.randn(grey.shape, generator=torch.Generator().manual_seed(42))]
    previous = None
    for sample in tests:
        with torch.no_grad():
            reference = model(sample).numpy()
        scores = session.run(None, {"input": sample.numpy()})[0]
        np.testing.assert_allclose(scores, reference, rtol=1e-4, atol=1e-4)
        if np.ptp(scores) < .1 or (previous is not None and np.allclose(previous, scores)):
            raise ValueError("Degenerate output")
        print("Score range", scores.min(), scores.max())
        previous = scores
    with zipfile.ZipFile("assets/recognition/food.zip", "w") as archive:
        archive.writestr(zipfile.ZipInfo("food.onnx"), temp.read_bytes())


if __name__ == "__main__":
    main()
