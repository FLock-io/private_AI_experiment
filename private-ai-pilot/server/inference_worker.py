import argparse
import json
import sys
import time
import traceback


def emit(payload):
    sys.stdout.write(json.dumps(payload) + "\n")
    sys.stdout.flush()


def detect_device(torch):
    if torch.backends.mps.is_available():
        return "mps", torch.float16
    if torch.cuda.is_available():
        return "cuda", torch.float16
    return "cpu", torch.float32


def build_prompt(tokenizer, messages):
    return tokenizer.apply_chat_template(
        messages,
        tokenize=False,
        add_generation_prompt=True,
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model-path", required=True)
    parser.add_argument("--model-id", required=True)
    args = parser.parse_args()

    try:
        import torch
        from transformers import AutoModelForImageTextToText, AutoTokenizer

        device, dtype = detect_device(torch)
        tokenizer = AutoTokenizer.from_pretrained(args.model_path, trust_remote_code=True)
        model = AutoModelForImageTextToText.from_pretrained(
            args.model_path,
            trust_remote_code=True,
            torch_dtype=dtype,
            low_cpu_mem_usage=True,
        )
        model.to(device)
        model.eval()

        emit(
            {
                "type": "ready",
                "model_id": args.model_id,
                "device": device,
                "dtype": str(dtype),
            }
        )

        for raw_line in sys.stdin:
            raw_line = raw_line.strip()
            if not raw_line:
                continue

            request = json.loads(raw_line)
            request_id = request["id"]

            if request.get("type") != "generate":
                emit({"id": request_id, "type": "error", "error": "Unsupported request type"})
                continue

            started_at = time.time()
            messages = request.get("messages", [])
            generation = request.get("generation", {})
            prompt = build_prompt(tokenizer, messages)
            inputs = tokenizer([prompt], return_tensors="pt")
            inputs = {name: tensor.to(device) for name, tensor in inputs.items()}

            max_new_tokens = int(generation.get("max_new_tokens", 256))
            temperature = float(generation.get("temperature", 0.7))
            top_p = float(generation.get("top_p", 0.8))
            do_sample = temperature > 0

            generate_kwargs = {
                "max_new_tokens": max_new_tokens,
                "do_sample": do_sample,
                "pad_token_id": tokenizer.pad_token_id or tokenizer.eos_token_id,
                "eos_token_id": tokenizer.eos_token_id,
            }
            if do_sample:
                generate_kwargs["temperature"] = temperature
                generate_kwargs["top_p"] = top_p

            with torch.inference_mode():
                output_ids = model.generate(**inputs, **generate_kwargs)

            prompt_tokens = inputs["input_ids"].shape[-1]
            completion_ids = output_ids[0][prompt_tokens:]
            text = tokenizer.decode(completion_ids, skip_special_tokens=True).strip()
            inference_time_ms = max(1, round((time.time() - started_at) * 1000))
            completion_tokens = int(completion_ids.shape[-1])
            tokens_per_second = round(completion_tokens / max(inference_time_ms / 1000, 0.001), 2)

            emit(
                {
                    "id": request_id,
                    "type": "response",
                    "text": text,
                    "prompt_tokens": int(prompt_tokens),
                    "completion_tokens": completion_tokens,
                    "tokens_per_second": tokens_per_second,
                    "inference_time_ms": inference_time_ms,
                }
            )
    except Exception as error:
        emit(
            {
                "type": "startup_error",
                "error": str(error),
                "traceback": traceback.format_exc(),
            }
        )
        raise


if __name__ == "__main__":
    main()
