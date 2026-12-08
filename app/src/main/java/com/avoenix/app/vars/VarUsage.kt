package com.avoenix.app.vars

import com.avoenix.app.core.*

/** How a flow uses one variable name. */
data class VarUse(val reads: Boolean, val writes: Boolean) {
    operator fun plus(o: VarUse) = VarUse(reads || o.reads, writes || o.writes)
}

/** A step that gives a variable a value written in the flow itself (no {placeholders}), for checking it against the variable's type. */
data class VarLiteralWrite(val name: String, val value: String)

/**
 * Finds where flows use variables and rewrites those places when a variable is renamed. A flow uses a variable when a step sets or reads
 * it, when a condition compares it, or when a {name} appears in a step's text. Pure Kotlin, unit-tested.
 */
object VarUsage {
    private fun placeholder(name: String) = Regex("\\{" + Regex.escape(name) + "\\}")
    private val ANY_PLACEHOLDER = Regex("\\{([A-Za-z][A-Za-z0-9_]{0,23})\\}")

    private fun placeholdersOf(text: String): Set<String> =
        if (!text.contains('{')) emptySet() else ANY_PLACEHOLDER.findAll(text).map { it.groupValues[1] }.toSet()

    private val ConditionType.isVar get() = name.startsWith("VAR_")

    private fun addAll(m: MutableMap<String, VarUse>, names: Collection<String>, u: VarUse) { names.forEach { m[it] = (m[it] ?: VarUse(false, false)) + u } }

    private fun stepUse(s: Step, m: MutableMap<String, VarUse>) {
        s.guard?.let { condUse(it, m) }
        when (s.action) {
            ActionType.SET_VAR, ActionType.READ_TEXT -> {
                val sp = FlowVars.split(s.target)
                if (sp != null) {
                    addAll(m, listOf(sp.first), VarUse(false, true))
                    addAll(m, placeholdersOf(sp.second), VarUse(true, false))
                }
            }
            ActionType.READ_OCR -> {
                val n = s.target.substringBefore('=').trim()
                if (FlowVars.isValidName(n)) addAll(m, listOf(n), VarUse(false, true))
            }
            else -> addAll(m, placeholdersOf(s.target), VarUse(true, false))
        }
    }

    private fun condUse(c: Condition, m: MutableMap<String, VarUse>) {
        if (c.type.isVar) {
            val sp = FlowVars.split(c.value)
            if (sp != null) { addAll(m, listOf(sp.first), VarUse(true, false)); addAll(m, placeholdersOf(sp.second), VarUse(true, false)) }
        } else addAll(m, placeholdersOf(c.value), VarUse(true, false))
    }

    /** Every variable name a flow touches, and how. Built-in names are included; the caller decides what to do with them. */
    fun uses(w: Workflow): Map<String, VarUse> {
        val m = LinkedHashMap<String, VarUse>()
        val g = w.graph
        if (g != null) g.nodes.forEach { n -> n.step?.let { stepUse(it, m) }; n.condition?.let { condUse(it, m) } }
        else { w.steps.forEach { stepUse(it, m) }; w.branches.forEach { b -> condUse(b.condition, m); b.steps.forEach { stepUse(it, m) } } }
        return m
    }

    /** Steps that set a variable to a plain typed-in value, so the value can be checked against the variable's type. */
    fun literalWrites(w: Workflow): List<VarLiteralWrite> {
        val steps = w.allSteps()
        return steps.filter { it.action == ActionType.SET_VAR }.mapNotNull { s ->
            val sp = FlowVars.split(s.target) ?: return@mapNotNull null
            if (sp.second.contains('{')) null else VarLiteralWrite(sp.first, sp.second)
        }
    }

    /** Steps that read screen text into a variable. */
    fun screenWrites(w: Workflow): Set<String> = w.allSteps().mapNotNull { s ->
        when (s.action) {
            ActionType.READ_TEXT -> FlowVars.split(s.target)?.first
            ActionType.READ_OCR -> s.target.substringBefore('=').trim().takeIf { FlowVars.isValidName(it) }
            else -> null
        }
    }.toSet()

    /** Names used inside messages that are shown on screen (Show message steps). */
    fun shownInMessages(w: Workflow): Set<String> = w.allSteps().filter { it.action == ActionType.NOTIFY }.flatMap { placeholdersOf(it.target) }.toSet()

    // ------------------------------------------------------------------ rename

    private fun renameIn(text: String, from: String, to: String) = if (!text.contains('{')) text else text.replace(placeholder(from), "{$to}")

    private fun renameStep(s: Step, from: String, to: String): Step {
        val guard = s.guard?.let { renameCond(it, from, to) }
        val target = when (s.action) {
            ActionType.SET_VAR, ActionType.READ_TEXT -> {
                val sp = FlowVars.split(s.target)
                if (sp == null) s.target else (if (sp.first == from) to else sp.first) + "=" + renameIn(sp.second, from, to)
            }
            ActionType.READ_OCR -> {
                val n = s.target.substringBefore('=')
                if (n.trim() == from) to + s.target.substring(n.length) else s.target
            }
            else -> renameIn(s.target, from, to)
        }
        return s.copy(target = target, guard = guard)
    }

    private fun renameCond(c: Condition, from: String, to: String): Condition {
        if (!c.type.isVar) return c.copy(value = renameIn(c.value, from, to))
        val sp = FlowVars.split(c.value) ?: return c
        return c.copy(value = (if (sp.first == from) to else sp.first) + "=" + renameIn(sp.second, from, to))
    }

    /** The flow with every use of [from] changed to [to]. */
    fun rename(w: Workflow, from: String, to: String): Workflow {
        if (from == to) return w
        val g = w.graph
        return w.copy(
            steps = w.steps.map { renameStep(it, from, to) },
            branches = w.branches.map { b -> Branch(renameCond(b.condition, from, to), b.steps.map { renameStep(it, from, to) }) },
            graph = g?.copy(nodes = g.nodes.map { n -> n.copy(step = n.step?.let { renameStep(it, from, to) }, condition = n.condition?.let { renameCond(it, from, to) }) }),
            vars = w.vars.map { if (it.name == from) it.copy(name = to) else it }
        )
    }

    /** Flows that use [name] (not counting flows that have a local of the same name, which hides a global). */
    fun flowsUsingGlobal(name: String, flows: List<Workflow>): List<Workflow> =
        flows.filter { f -> f.vars.none { it.name == name } && uses(f).containsKey(name) }

    fun flowsUsingLocal(name: String, flow: Workflow): Boolean = uses(flow).containsKey(name)
}
