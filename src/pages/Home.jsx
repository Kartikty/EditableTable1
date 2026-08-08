import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const Home = ({ tasks, loading, error, fetchTasks, addTask, toggleTaskComplete, deleteTask }) => {
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [adding, setAdding] = useState(false)
  const navigate = useNavigate()

  const handleAddTask = async (e) => {
    e.preventDefault()
    const title = newTaskTitle.trim()
    if (!title) return

    setAdding(true)
    try {
      await addTask(title)
      setNewTaskTitle('')
    } catch (err) {
      alert(err.message || 'Could not add task')
    } finally {
      setAdding(false)
    }
  }

  const handleToggleComplete = async (task) => {
    try {
      await toggleTaskComplete(task)
    } catch (err) {
      alert(err.message || 'Could not update task')
    }
  }

  const handleDeleteTask = async (taskId, e) => {
    e.stopPropagation()
    try {
      await deleteTask(taskId)
    } catch (err) {
      alert(err.message || 'Could not delete task')
    }
  }

  const handleTaskClick = (taskId) => {
    navigate(`/tasks/${taskId}`)
  }

  const completedCount = tasks.filter((t) => t.completed).length

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-800">
          📋 TaskFlow Dashboard
        </h1>
        <span className="bg-indigo-50 text-indigo-700 text-sm font-semibold px-3 py-1 rounded-full">
          {completedCount} / {tasks.length} completed
        </span>
      </header>

      {/* Add Task Form */}
      <form onSubmit={handleAddTask} className="flex flex-col sm:flex-row gap-2 mb-6">
        <input
          type="text"
          value={newTaskTitle}
          onChange={(e) => setNewTaskTitle(e.target.value)}
          placeholder="Add a new task..."
          disabled={adding}
          className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-100"
        />
        <button
          type="submit"
          disabled={adding || !newTaskTitle.trim()}
          className="bg-indigo-600 text-white font-medium px-4 py-2 rounded-md text-sm sm:text-base hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed transition-colors"
        >
          {adding ? 'Adding...' : 'Add Task'}
        </button>
      </form>

      {/* Task List */}
      <div>
        {loading && (
          <p className="text-center text-gray-500 py-8">Loading tasks...</p>
        )}

        {!loading && error && (
          <div className="text-center text-red-700 py-8">
            <p className="mb-3">{error}</p>
            <button
              onClick={fetchTasks}
              className="bg-red-600 text-white px-4 py-2 rounded-md text-sm hover:bg-red-700 transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && tasks.length === 0 && (
          <p className="text-center text-gray-500 py-8">
            No tasks yet. Add one above!
          </p>
        )}

        {!loading && !error && tasks.length > 0 && (
          <ul className="flex flex-col gap-2">
            {tasks.map((task) => (
              <li
                key={task.id}
                onClick={() => handleTaskClick(task.id)}
                className="flex items-center gap-3 border border-gray-200 rounded-lg px-3 py-3 cursor-pointer hover:bg-gray-50 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={task.completed}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => handleToggleComplete(task)}
                  className="w-4 h-4 shrink-0 accent-indigo-600"
                />
                <span
                  className={`flex-1 break-words text-sm sm:text-base ${
                    task.completed ? 'line-through text-gray-400' : 'text-gray-800'
                  }`}
                >
                  {task.title}
                </span>
                <button
                  onClick={(e) => handleDeleteTask(task.id, e)}
                  className="shrink-0 bg-red-50 text-red-600 text-xs sm:text-sm font-medium px-3 py-1.5 rounded-md hover:bg-red-100 transition-colors"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export default Home