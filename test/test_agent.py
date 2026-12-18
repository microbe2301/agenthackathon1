"""Offline tests for the real LiveKit function tool, without a Mazed session."""

import json
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock

from livekit.rtc import RpcError

from agent import garden_agent


class ReflectTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.rpc = AsyncMock(return_value="Tap Save to confirm.")
        room = SimpleNamespace(local_participant=SimpleNamespace(perform_rpc=self.rpc))
        agent = garden_agent(SimpleNamespace(room=room), SimpleNamespace(identity="visitor"))
        (self.reflect,) = agent.tools

    async def test_forward_exact_turn(self):
        self.assertEqual(self.reflect.info.name, "reflect")
        for text in ('She said “I’d use it.”', "yes", "no"):
            self.rpc.reset_mock()
            self.assertEqual(await self.reflect(text), "Tap Save to confirm.")
            self.rpc.assert_awaited_once_with(
                destination_identity="visitor",
                method="resoma.reflect",
                payload=json.dumps({"text": text}, ensure_ascii=False),
            )

    async def test_no_retry_or_success_claim_on_error(self):
        self.rpc.side_effect = RpcError(1501, "Disconnected")
        self.assertIn("couldn't confirm", await self.reflect("Yes"))
        self.rpc.assert_awaited_once()

    async def test_empty_input(self):
        self.assertIn("repeat", await self.reflect("  "))
        self.rpc.assert_not_awaited()
